document.addEventListener('DOMContentLoaded', () => {
    // State management
    let allUpdates = [];
    let filteredUpdates = [];
    let currentFilter = 'all';
    let searchQuery = '';
    let selectedUpdateForTweet = null;

    // DOM Elements
    const btnRefresh = document.getElementById('btn-refresh');
    const lastUpdatedBadge = document.getElementById('last-updated-badge');
    const searchInput = document.getElementById('search-input');
    const filterButtons = document.querySelectorAll('.filter-btn');
    const statsBadge = document.getElementById('stats-badge');
    
    // Panel/State Elements
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const emptyState = document.getElementById('empty-state');
    const releaseTimeline = document.getElementById('release-timeline');
    const btnRetry = document.getElementById('btn-retry');

    // Tweet Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnCancelTweet = document.getElementById('btn-cancel-tweet');
    const btnSendTweet = document.getElementById('btn-send-tweet');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCounter = document.getElementById('char-counter');
    const charWarning = document.getElementById('char-warning');
    const modalUpdateBadge = document.getElementById('modal-update-badge');
    const modalUpdateDate = document.getElementById('modal-update-date');
    const modalUpdateText = document.getElementById('modal-update-text');
    
    // Toast Element
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toast-message');

    // Init
    fetchReleases();

    // Event Listeners
    btnRefresh.addEventListener('click', () => fetchReleases(true));
    btnRetry.addEventListener('click', () => fetchReleases(true));
    
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        applyFilters();
    });

    filterButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            filterButtons.forEach(btn => btn.classList.remove('active'));
            const clickedBtn = e.target.closest('.filter-btn');
            clickedBtn.classList.add('active');
            currentFilter = clickedBtn.dataset.filter;
            applyFilters();
        });
    });

    // Close Modal Events
    btnCloseModal.addEventListener('click', closeModal);
    btnCancelTweet.addEventListener('click', closeModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeModal();
    });

    // Textarea character limit checking
    tweetTextarea.addEventListener('input', updateCharCount);

    // Send Tweet Event
    btnSendTweet.addEventListener('click', publishTweet);

    // Keyboard navigation for modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !tweetModal.classList.contains('hidden')) {
            closeModal();
        }
    });

    // Functions
    async function fetchReleases(refresh = false) {
        showState('loading');
        
        // Spin icon during loading
        const spinner = btnRefresh.querySelector('.spinner-icon');
        if (spinner) spinner.classList.add('spinning');
        btnRefresh.disabled = true;

        try {
            const response = await fetch(`/api/releases?refresh=${refresh}`);
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || 'Server error fetching release notes');
            }

            // Process and flatten entry updates
            allUpdates = [];
            data.entries.forEach(entry => {
                const parsedUpdates = parseEntryContent(entry.content, entry.date, entry.link);
                allUpdates.push(...parsedUpdates);
            });

            // Update timestamp UI
            const fetchDate = new Date(data.fetched_at * 1000);
            lastUpdatedBadge.textContent = `Last updated: ${fetchDate.toLocaleTimeString()} (${data.cached ? 'Cached' : 'Fresh'})`;
            if (data.warning) {
                showToast(data.warning);
            }

            applyFilters();
        } catch (error) {
            console.error('Error fetching release notes:', error);
            errorMessage.textContent = error.message;
            showState('error');
            lastUpdatedBadge.textContent = 'Last updated: Failed to fetch';
        } finally {
            if (spinner) spinner.classList.remove('spinning');
            btnRefresh.disabled = false;
        }
    }

    function parseEntryContent(contentHtml, entryDate, entryLink) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = contentHtml;
        
        const updates = [];
        let currentUpdate = null;
        
        Array.from(tempDiv.children).forEach((child) => {
            const tagName = child.tagName.toLowerCase();
            
            // Map common Cloud Release Notes headings (h3, h4)
            if (tagName === 'h3' || tagName === 'h4') {
                if (currentUpdate) {
                    updates.push(currentUpdate);
                }
                const typeText = child.textContent.trim();
                currentUpdate = {
                    type: typeText,
                    typeKey: mapTypeToKey(typeText),
                    date: entryDate,
                    link: entryLink,
                    elements: []
                };
            } else {
                if (!currentUpdate) {
                    currentUpdate = {
                        type: 'Feature', // fallback default
                        typeKey: 'feature',
                        date: entryDate,
                        link: entryLink,
                        elements: []
                    };
                }
                currentUpdate.elements.push(child.outerHTML);
            }
        });
        
        if (currentUpdate) {
            updates.push(currentUpdate);
        }
        
        // Clean summaries and HTML
        updates.forEach(update => {
            const wrapper = document.createElement('div');
            wrapper.innerHTML = update.elements.join('');
            update.textSummary = wrapper.textContent.trim().replace(/\s+/g, ' ');
            update.htmlContent = update.elements.join('');
        });
        
        return updates;
    }

    function mapTypeToKey(typeText) {
        const type = typeText.toLowerCase();
        if (type.includes('feature')) return 'feature';
        if (type.includes('change')) return 'change';
        if (type.includes('announcement')) return 'announcement';
        if (type.includes('issue') || type.includes('deprecation') || type.includes('bug')) return 'issue';
        return 'change'; // default fallback
    }

    function applyFilters() {
        filteredUpdates = allUpdates.filter(update => {
            // Type Filter
            const matchesFilter = (currentFilter === 'all' || update.typeKey === currentFilter);
            
            // Search Query Filter
            const matchesSearch = !searchQuery || 
                update.type.toLowerCase().includes(searchQuery) ||
                update.date.toLowerCase().includes(searchQuery) ||
                update.textSummary.toLowerCase().includes(searchQuery);
                
            return matchesFilter && matchesSearch;
        });

        statsBadge.textContent = `Showing ${filteredUpdates.length} of ${allUpdates.length} updates`;

        if (filteredUpdates.length === 0) {
            showState(allUpdates.length === 0 ? 'loading' : 'empty');
        } else {
            showState('content');
            renderTimeline();
        }
    }

    function renderTimeline() {
        releaseTimeline.innerHTML = '';
        
        // Group updates by date for a chronological layout
        const groups = {};
        filteredUpdates.forEach(update => {
            if (!groups[update.date]) {
                groups[update.date] = [];
            }
            groups[update.date].push(update);
        });

        Object.keys(groups).forEach(date => {
            const groupContainer = document.createElement('div');
            groupContainer.className = 'timeline-group';
            
            const header = document.createElement('div');
            header.className = 'timeline-date-header';
            header.innerHTML = `
                <div class="timeline-dot"></div>
                <span class="timeline-date-text">${date}</span>
            `;
            
            const cardsContainer = document.createElement('div');
            cardsContainer.className = 'group-cards';
            
            groups[date].forEach(update => {
                const card = document.createElement('div');
                card.className = 'update-card';
                card.style.setProperty('--badge-color', `var(--color-${update.typeKey})`);
                card.style.setProperty('--badge-bg', `var(--color-${update.typeKey}-bg)`);
                
                card.innerHTML = `
                    <div class="card-header">
                        <span class="type-badge ${update.typeKey}">${update.type}</span>
                        <div class="card-actions">
                            <button class="btn-card-action tweet" title="Tweet about this update">
                                <svg viewBox="0 0 24 24">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        ${update.htmlContent}
                    </div>
                `;

                // Wire up tweet button click
                const btnTweet = card.querySelector('.tweet');
                btnTweet.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openTweetModal(update);
                });

                // Clicking the card itself allows selecting it too
                card.addEventListener('click', () => {
                    openTweetModal(update);
                });

                cardsContainer.appendChild(card);
            });

            groupContainer.appendChild(header);
            groupContainer.appendChild(cardsContainer);
            releaseTimeline.appendChild(groupContainer);
        });
    }

    function showState(state) {
        loadingState.classList.add('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.add('hidden');
        releaseTimeline.classList.add('hidden');

        switch (state) {
            case 'loading':
                loadingState.classList.remove('hidden');
                break;
            case 'error':
                errorState.classList.remove('hidden');
                break;
            case 'empty':
                emptyState.classList.remove('hidden');
                break;
            case 'content':
                releaseTimeline.classList.remove('hidden');
                break;
        }
    }

    // Modal Operations
    function openTweetModal(update) {
        selectedUpdateForTweet = update;
        
        // Populate static update info in modal
        modalUpdateBadge.className = `preview-badge ${update.typeKey}`;
        modalUpdateBadge.textContent = update.type;
        modalUpdateDate.textContent = update.date;
        modalUpdateText.textContent = update.textSummary.length > 150 
            ? update.textSummary.substring(0, 147) + '...'
            : update.textSummary;
        
        // Generate pre-populated tweet draft
        const draftText = generateDefaultTweetText(update);
        tweetTextarea.value = draftText;
        
        tweetModal.classList.remove('hidden');
        tweetTextarea.focus();
        
        updateCharCount();
    }

    function closeModal() {
        tweetModal.classList.add('hidden');
        selectedUpdateForTweet = null;
    }

    function generateDefaultTweetText(update) {
        const prefix = `BigQuery ${update.type} (${update.date}): `;
        const hashtags = "\n#BigQuery #GoogleCloud";
        // Default to release-notes anchor if ID exists
        let url = update.link;
        if (!url && update.id) {
            const anchor = update.id.split('#')[1];
            url = `https://cloud.google.com/bigquery/docs/release-notes#${anchor}`;
        }
        if (!url) {
            url = "https://cloud.google.com/bigquery/docs/release-notes";
        }

        // Twitter shortens all URLs to 23 characters for character counting
        const twitterUrlLength = 23;
        const totalReservedLength = prefix.length + 1 + twitterUrlLength + hashtags.length;
        const maxSummaryLength = 280 - totalReservedLength;
        
        let summary = update.textSummary;
        if (summary.length > maxSummaryLength) {
            summary = summary.substring(0, maxSummaryLength - 3) + "...";
        }
        
        return `${prefix}${summary}\n${url}${hashtags}`;
    }

    function updateCharCount() {
        const text = tweetTextarea.value;
        
        // URL character count logic (Twitter counts any URL as 23 characters)
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        const urls = text.match(urlRegex) || [];
        
        let textWithoutUrls = text;
        urls.forEach(url => {
            textWithoutUrls = textWithoutUrls.replace(url, '');
        });
        
        const count = textWithoutUrls.length + (urls.length * 23);
        
        charCounter.textContent = `${count} / 280`;
        
        // Style changes based on length
        charCounter.className = 'char-counter';
        charWarning.classList.add('hidden');
        btnSendTweet.disabled = false;
        
        if (count >= 250 && count < 280) {
            charCounter.classList.add('near-limit');
            charWarning.textContent = "Nearing character limit!";
            charWarning.classList.remove('hidden');
        } else if (count >= 280) {
            charCounter.classList.add('over-limit');
            charWarning.textContent = "Character limit exceeded!";
            charWarning.classList.remove('hidden');
            btnSendTweet.disabled = true;
        }
    }

    function publishTweet() {
        const tweetText = tweetTextarea.value;
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
        
        window.open(twitterIntentUrl, '_blank');
        closeModal();
        showToast("Opening Twitter Web Intent...");
    }

    // Toast Notification helper
    let toastTimeout;
    function showToast(message) {
        toastMessage.textContent = message;
        toast.classList.remove('hidden');
        
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            toast.classList.add('hidden');
        }, 4000);
    }
});
