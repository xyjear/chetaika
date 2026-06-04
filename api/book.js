const GOOGLE_BOOKS_API = 'https://www.googleapis.com/books/v1/volumes';

module.exports = async function handler(req, res) {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  
  if (!apiKey) {
    return res.status(500).json({ error: 'API key not configured' });
  }

  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: 'Book ID is required' });
  }

  try {
    const response = await fetch(`${GOOGLE_BOOKS_API}/${id}?key=${apiKey}`);
    
    if (!response.ok) {
      if (response.status === 404) {
        return res.status(404).json({ error: 'Book not found' });
      }
      const errorData = await response.json().catch(() => ({}));
      return res.status(response.status).json({ 
        error: errorData.error?.message || `API error: ${response.status}` 
      });
    }

    const data = await response.json();
    
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1200');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    
    return res.status(200).json(data);
  } catch (error) {
    console.error('Book fetch error:', error);
    return res.status(500).json({ error: 'Failed to fetch book details' });
  }
};
