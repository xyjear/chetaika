const GOOGLE_BOOKS_API = 'https://www.googleapis.com/books/v1/volumes';

module.exports = async function handler(req, res) {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  
  if (!apiKey) {
    return res.status(500).json({ error: 'API key not configured' });
  }

  const { q = '', startIndex = '0', orderBy = 'relevance', maxResults = '20' } = req.query;

  if (!q.trim()) {
    return res.status(400).json({ error: 'Search query is required' });
  }

  try {
    const params = new URLSearchParams({
      q: q.trim(),
      startIndex: String(Math.max(0, parseInt(startIndex) || 0)),
      maxResults: String(Math.min(40, Math.max(1, parseInt(maxResults) || 20))),
      orderBy,
      key: apiKey
    });

    const response = await fetch(`${GOOGLE_BOOKS_API}?${params}`);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return res.status(response.status).json({
        error: errorData.error?.message || `API error: ${response.status}`
      });
    }

    const data = await response.json();
    
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    
    return res.status(200).json(data);
  } catch (error) {
    console.error('Search error:', error);
    return res.status(500).json({ error: 'Failed to fetch books' });
  }
};
