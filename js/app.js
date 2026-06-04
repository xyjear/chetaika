// State management
const state = {
  query: '',
  searchType: '',
  minRating: '',
  startIndex: 0,
  totalItems: 0,
  books: [],
  currentBook: null,
  isLoading: false,
  theme: 'light',
  hasSearched: false
};

// DOM Elements
const elements = {
  themeToggle: document.getElementById('themeToggle'),
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  searchType: document.getElementById('searchType'),
  minRating: document.getElementById('minRating'),
  searchBtn: document.getElementById('searchBtn'),
  resetBtn: document.getElementById('resetBtn'),
  skeletonGrid: document.getElementById('skeletonGrid'),
  booksGrid: document.getElementById('booksGrid'),
  resultsHeader: document.getElementById('resultsHeader'),
  resultsCount: document.getElementById('resultsCount'),
  errorMessage: document.getElementById('errorMessage'),
  errorText: document.getElementById('errorText'),
  emptyState: document.getElementById('emptyState'),
  pagination: document.getElementById('pagination'),
  prevBtn: document.getElementById('prevBtn'),
  nextBtn: document.getElementById('nextBtn'),
  paginationInfo: document.getElementById('paginationInfo'),
  scrollTop: document.getElementById('scrollTop'),
  modalOverlay: document.getElementById('modalOverlay'),
  modalClose: document.getElementById('modalClose'),
  modalContent: document.getElementById('modalContent')
};

// Initialize app
function init() {
  loadTheme();
  loadLastSearch();
  setupEventListeners();
  searchBooks('bestseller');
}

// Theme management
function loadTheme() {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme) {
    state.theme = savedTheme;
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    state.theme = prefersDark ? 'dark' : 'light';
  }
  applyTheme();
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  localStorage.setItem('theme', state.theme);
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  applyTheme();
}

// Load last search from localStorage
function loadLastSearch() {
  const lastSearch = localStorage.getItem('lastSearch');
  if (lastSearch) {
    try {
      const { query, searchType, minRating } = JSON.parse(lastSearch);
      elements.searchInput.value = query || '';
      elements.searchType.value = searchType || '';
      elements.minRating.value = minRating || '';
      state.query = query || '';
      state.searchType = searchType || '';
      state.minRating = minRating || '';
    } catch (e) {
      console.error('Failed to load last search:', e);
    }
  }
}

// Save search to localStorage
function saveSearch() {
  localStorage.setItem('lastSearch', JSON.stringify({
    query: state.query,
    searchType: state.searchType,
    minRating: state.minRating
  }));
}

// Event Listeners
function setupEventListeners() {
  elements.themeToggle.addEventListener('click', toggleTheme);
  
  elements.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSearch();
  });
  
  elements.resetBtn.addEventListener('click', handleReset);
  
  // Debounced search on input
  let debounceTimer;
  elements.searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (elements.searchInput.value.length >= 3) {
        handleSearch();
      }
    }, 500);
  });
  
  elements.searchType.addEventListener('change', handleSearch);
  elements.minRating.addEventListener('change', handleSearch);
  
  elements.prevBtn.addEventListener('click', () => {
    if (state.startIndex > 0) {
      state.startIndex -= 20;
      searchBooks(state.query || 'bestseller');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
  
  elements.nextBtn.addEventListener('click', () => {
    if (state.startIndex + 20 < state.totalItems) {
      state.startIndex += 20;
      searchBooks(state.query || 'bestseller');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
  
  elements.scrollTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  
  window.addEventListener('scroll', handleScroll);
  
  elements.modalClose.addEventListener('click', closeModal);
  elements.modalOverlay.addEventListener('click', (e) => {
    if (e.target === elements.modalOverlay) {
      closeModal();
    }
  });
  
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
    }
  });
}

// Handle scroll for "scroll to top" button
function handleScroll() {
  if (window.scrollY > 300) {
    elements.scrollTop.classList.add('visible');
  } else {
    elements.scrollTop.classList.remove('visible');
  }
}

// Search handlers
function handleSearch() {
  const query = elements.searchInput.value.trim();
  state.query = query;
  state.searchType = elements.searchType.value;
  state.minRating = elements.minRating.value;
  state.startIndex = 0;
  state.hasSearched = true;
  saveSearch();
  searchBooks(query || 'bestseller');
}

function handleReset() {
  elements.searchInput.value = '';
  elements.searchType.value = '';
  elements.minRating.value = '';
  state.query = '';
  state.searchType = '';
  state.minRating = '';
  state.startIndex = 0;
  state.hasSearched = false;
  saveSearch();
  searchBooks('bestseller');
}

// API calls
async function searchBooks(query) {
  if (state.isLoading) return;
  
  state.isLoading = true;
  showLoading();
  
  try {
    let searchQuery = query;
    if (state.searchType && query !== 'bestseller') {
      searchQuery = `${state.searchType}:${query}`;
    }
    
    // Filter by rating on client side since API doesn't support it well
    const params = new URLSearchParams({
      q: searchQuery,
      startIndex: state.startIndex,
      maxResults: 40
    });
    
    const response = await fetch(`/api/search?${params}`);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Ошибка при поиске книг');
    }
    
    let books = data.items || [];
    
    // Filter by minimum rating
    if (state.minRating) {
      const min = parseFloat(state.minRating);
      books = books.filter(book => book.volumeInfo?.averageRating >= min);
    }
    
    state.books = books;
    state.totalItems = data.totalItems || 0;
    
    renderBooks();
    updatePagination();
  } catch (error) {
    showError(error.message);
  } finally {
    state.isLoading = false;
    hideLoading();
  }
}

async function fetchBookDetails(bookId) {
  try {
    const response = await fetch(`/api/book?id=${bookId}`);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Ошибка при загрузке информации о книге');
    }
    
    return data;
  } catch (error) {
    throw error;
  }
}

// UI Rendering
function showLoading() {
  elements.skeletonGrid.style.display = 'grid';
  elements.booksGrid.style.display = 'none';
  elements.errorMessage.classList.remove('visible');
  elements.emptyState.classList.remove('visible');
  elements.resultsHeader.style.display = 'none';
  elements.pagination.style.display = 'none';
  elements.searchBtn.classList.add('loading');
  elements.searchBtn.disabled = true;
}

function hideLoading() {
  elements.skeletonGrid.style.display = 'none';
  elements.searchBtn.classList.remove('loading');
  elements.searchBtn.disabled = false;
}

function showError(message) {
  elements.errorText.textContent = message;
  elements.errorMessage.classList.add('visible');
  elements.booksGrid.style.display = 'none';
  elements.emptyState.classList.remove('visible');
  elements.resultsHeader.style.display = 'none';
  elements.pagination.style.display = 'none';
}

function showEmpty() {
  const emptyText = document.getElementById('emptyText');
  if (state.hasSearched) {
    emptyText.textContent = 'По вашему запросу ничего не найдено';
  } else {
    emptyText.textContent = 'Введите запрос для поиска книг';
  }
  elements.emptyState.classList.add('visible');
  elements.booksGrid.style.display = 'none';
  elements.errorMessage.classList.remove('visible');
  elements.resultsHeader.style.display = 'none';
  elements.pagination.style.display = 'none';
}

function renderBooks() {
  if (state.books.length === 0) {
    showEmpty();
    return;
  }
  
  elements.booksGrid.style.display = 'grid';
  elements.errorMessage.classList.remove('visible');
  elements.emptyState.classList.remove('visible');
  elements.resultsHeader.style.display = 'block';
  
  // Update results count
  const startItem = state.startIndex + 1;
  const endItem = Math.min(state.startIndex + state.books.length, state.totalItems);
  elements.resultsCount.textContent = `Найдено ${state.totalItems.toLocaleString()} книг (показано ${startItem}-${endItem})`;
  
  // Render book cards
  elements.booksGrid.innerHTML = state.books.map((book, index) => createBookCard(book, index)).join('');
  
  // Add click handlers
  elements.booksGrid.querySelectorAll('.book-card').forEach((card, index) => {
    card.addEventListener('click', () => openBookModal(state.books[index]));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openBookModal(state.books[index]);
      }
    });
  });
}

function createBookCard(book, index) {
  const { volumeInfo, id } = book;
  const { title, authors, publishedDate, averageRating, imageLinks } = volumeInfo;
  
  // Use smallThumbnail with zoom=1 for more reliable cover images
  const coverUrl = imageLinks?.smallThumbnail?.replace('http:', 'https:')?.replace('zoom=3', 'zoom=1') ||
                   imageLinks?.thumbnail?.replace('http:', 'https:')?.replace('zoom=3', 'zoom=1') || null;
  const year = publishedDate ? new Date(publishedDate).getFullYear() : null;
  const authorText = authors ? authors.join(', ') : 'Автор не указан';
  
  return `
    <article class="book-card" tabindex="0" role="button" aria-label="Открыть информацию о книге ${title}" style="animation-delay: ${index * 0.05}s">
      <div class="book-cover">
        ${coverUrl 
          ? `<img src="${coverUrl}" alt="${escapeHtml(title)}" loading="lazy">`
          : `<div class="book-cover-placeholder">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
              </svg>
            </div>`
        }
      </div>
      <div class="book-info">
        <h3 class="book-title">${escapeHtml(title)}</h3>
        <p class="book-author">${escapeHtml(authorText)}</p>
        <div class="book-meta">
          ${year ? `<span>${year}</span>` : '<span></span>'}
          ${averageRating ? createRatingStars(averageRating) : ''}
        </div>
      </div>
    </article>
  `;
}

function createRatingStars(rating) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  let stars = '';
  
  for (let i = 0; i < 5; i++) {
    if (i < fullStars) {
      stars += '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>';
    } else if (i === fullStars && hasHalfStar) {
      stars += '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" opacity="0.5"></polygon></svg>';
    } else {
      stars += '<svg class="empty" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>';
    }
  }
  
  return `<div class="book-rating">${stars}</div>`;
}

function updatePagination() {
  const currentPage = Math.floor(state.startIndex / 20) + 1;
  const totalPages = Math.ceil(state.totalItems / 20);
  
  if (state.totalItems > 20) {
    elements.pagination.style.display = 'flex';
    elements.prevBtn.disabled = state.startIndex === 0;
    elements.nextBtn.disabled = state.startIndex + 20 >= state.totalItems;
    elements.paginationInfo.textContent = `Страница ${currentPage} из ${totalPages}`;
  } else {
    elements.pagination.style.display = 'none';
  }
}

// Modal functions
async function openBookModal(book) {
  const { volumeInfo } = book;
  
  // Show modal with loading state
  elements.modalContent.innerHTML = '<div class="skeleton-card" style="height: 400px;"><div class="skeleton-cover" style="height: 100%;"></div></div>';
  elements.modalOverlay.classList.add('visible');
  document.body.style.overflow = 'hidden';
  
  try {
    // Fetch full book details
    const fullBook = await fetchBookDetails(book.id);
    state.currentBook = fullBook;
    renderModalContent(fullBook);
  } catch (error) {
    // Use the data we already have
    renderModalContent(book);
  }
}

function renderModalContent(book) {
  const { volumeInfo } = book;
  const {
    title,
    authors,
    description: bookDescription,
    categories,
    publishedDate,
    pageCount,
    publisher,
    averageRating,
    ratingsCount,
    imageLinks,
    previewLink,
    infoLink
  } = volumeInfo;
  
  // Use smallThumbnail for more reliable cover images (zoom=1)
  const coverUrl = imageLinks?.smallThumbnail?.replace('http:', 'https:')?.replace('zoom=3', 'zoom=1') ||
                   imageLinks?.thumbnail?.replace('http:', 'https:')?.replace('zoom=3', 'zoom=1') || null;
  const year = publishedDate ? new Date(publishedDate).getFullYear() : null;
  const authorText = authors ? authors.join(', ') : 'Автор не указан';
  
  elements.modalContent.innerHTML = `
    <div class="modal-grid">
      <div class="modal-cover">
        ${coverUrl
          ? `<img src="${coverUrl}" alt="${escapeHtml(title)}" onerror="this.parentElement.innerHTML='<div class=\\'modal-cover-placeholder\\'><svg viewBox=\\'0 0 24 24\\' fill=\\'none\\' stroke=\\'currentColor\\' stroke-width=\\'2\\'><path d=\\'M4 19.5A2.5 2.5 0 0 1 6.5 17H20\\'></path><path d=\\'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z\\'></path></svg></div>'">`
          : `<div class="modal-cover-placeholder">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
              </svg>
            </div>`
        }
      </div>
      <div class="modal-details">
        <h2>${escapeHtml(title)}</h2>
        <p class="modal-authors">${escapeHtml(authorText)}</p>
        
        ${averageRating ? `
          <div class="modal-rating">
            <div class="stars">
              ${createRatingStars(averageRating)}
            </div>
            <span class="modal-rating-count">(${ratingsCount || 0} оценок)</span>
          </div>
        ` : ''}
        
        ${bookDescription ? `
          <div class="modal-description truncated" id="modalDescription">
            ${bookDescription}
          </div>
          <button class="btn-text-link" id="toggleDescription">Показать полностью</button>
        ` : '<p class="modal-description">Описание отсутствует</p>'}
        
        <div class="modal-meta">
          ${year ? `
            <div class="meta-item">
              <div class="meta-label">Год издания</div>
              <div class="meta-value">${year}</div>
            </div>
          ` : ''}
          ${pageCount ? `
            <div class="meta-item">
              <div class="meta-label">Страниц</div>
              <div class="meta-value">${pageCount}</div>
            </div>
          ` : ''}
          ${publisher ? `
            <div class="meta-item">
              <div class="meta-label">Издательство</div>
              <div class="meta-value">${escapeHtml(publisher)}</div>
            </div>
          ` : ''}
          ${volumeInfo.language ? `
            <div class="meta-item">
              <div class="meta-label">Язык</div>
              <div class="meta-value">${getLanguageName(volumeInfo.language)}</div>
            </div>
          ` : ''}
        </div>
        
        ${categories && categories.length > 0 ? `
          <div class="modal-categories">
            ${categories.map(cat => `<span class="category-tag">${escapeHtml(cat)}</span>`).join('')}
          </div>
        ` : ''}
        
        <div class="modal-actions">
          ${previewLink || infoLink ? `
            <a href="${previewLink || infoLink}" target="_blank" rel="noopener noreferrer" class="btn btn-google">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
              Подробнее на Google
            </a>
          ` : ''}
        </div>
      </div>
    </div>
  `;
  
  // Setup description toggle - hide button if text is short
  const toggleBtn = document.getElementById('toggleDescription');
  const modalDesc = document.getElementById('modalDescription');
  if (toggleBtn && modalDesc) {
    // Check if text is truncated
    requestAnimationFrame(() => {
      const isTruncated = modalDesc.scrollHeight > modalDesc.clientHeight;
      if (!isTruncated) {
        toggleBtn.style.display = 'none';
        modalDesc.classList.remove('truncated');
      }
    });
    
    toggleBtn.addEventListener('click', () => {
      modalDesc.classList.toggle('truncated');
      toggleBtn.textContent = modalDesc.classList.contains('truncated') ? 'Показать полностью' : 'Свернуть';
    });
  }
}

function closeModal() {
  elements.modalOverlay.classList.remove('visible');
  document.body.style.overflow = '';
  state.currentBook = null;
}

// Utility functions
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getLanguageName(code) {
  const languages = {
    'ru': 'Русский',
    'en': 'Английский',
    'de': 'Немецкий',
    'fr': 'Французский',
    'es': 'Испанский',
    'it': 'Итальянский',
    'pt': 'Португальский',
    'zh': 'Китайский',
    'ja': 'Японский',
    'ko': 'Корейский'
  };
  return languages[code] || code.toUpperCase();
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', init);
