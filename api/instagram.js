const RAPIDAPI_KEY = '1527ccb988msha527539e5666097p1c32b2jsn074e042cf455';
const RAPIDAPI_HOST = 'instagram-downloader-download-instagram-videos-stories.p.rapidapi.com';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const fileUrl = req.query.url;
    if (fileUrl) {
      return handleDownload(fileUrl, res);
    }
    return res.status(400).json({ error: 'URL parameter required' });
  }

  if (req.method === 'POST') {
    const { url } = req.body || {};
    if (!url) {
      return res.status(400).json({ error: 'URL required' });
    }
    return handleInstagramFetch(url, res);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

async function handleDownload(fileUrl, res) {
  try {
    const response = await fetch(fileUrl);
    const buffer = await response.arrayBuffer();
    
    const contentType = response.headers.get('content-type') || 
                       (fileUrl.match(/\.mp4/) ? 'video/mp4' : 'image/jpeg');
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', response.headers.get('content-length'));
    res.setHeader('Content-Disposition', 'attachment; filename="instagram_media"');
    
    return res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

async function handleInstagramFetch(url, res) {
  try {
    const response = await fetch(`https://${RAPIDAPI_HOST}/index?url=${encodeURIComponent(url)}`, {
      method: 'GET',
      headers: {
        'X-RapidAPI-Key': RAPIDAPI_KEY,
        'X-RapidAPI-Host': RAPIDAPI_HOST
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const result = await response.json();

    if (!result || !result.url) {
      throw new Error('No media found');
    }

    // Format response untuk frontend
    const mediaList = [];

    // Handle video/reels
    if (result.url && result.url.includes('.mp4')) {
      mediaList.push({
        url: result.url,
        type: 'video',
        thumbnail: result.thumbnail || result.url
      });
    }
    
    // Handle foto
    if (result.url && !result.url.includes('.mp4')) {
      mediaList.push({
        url: result.url,
        type: 'image',
        thumbnail: result.url
      });
    }

    // Handle carousel (multiple media)
    if (result.media && Array.isArray(result.media)) {
      result.media.forEach(item => {
        mediaList.push({
          url: item.url,
          type: item.type === 'video' ? 'video' : 'image',
          thumbnail: item.thumbnail || item.url
        });
      });
    }

    return res.status(200).json({
      success: true,
      username: result.username || result.owner_username || 'instagram_user',
      caption: result.caption || result.title || '',
      likes: result.likes || result.like_count || 0,
      comments: result.comments || result.comment_count || 0,
      taken_at: Math.floor(Date.now() / 1000),
      media: mediaList
    });

  } catch (error) {
    console.error('RapidAPI error:', error);
    
    // Fallback ke layanan gratis jika RapidAPI gagal
    return handleFallbackFetch(url, res);
  }
}

// Fallback jika RapidAPI error
async function handleFallbackFetch(url, res) {
  try {
    const response = await fetch(`https://instagramdl.xyz/api/?url=${encodeURIComponent(url)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    
    const result = await response.json();
    
    if (result && result.status === 'success') {
      const mediaList = [];
      
      if (result.url) {
        mediaList.push({
          url: result.url,
          type: result.url.includes('.mp4') ? 'video' : 'image',
          thumbnail: result.thumbnail || result.url
        });
      }
      
      if (result.media && Array.isArray(result.media)) {
        result.media.forEach(item => {
          mediaList.push({
            url: item.url,
            type: item.url.includes('.mp4') ? 'video' : 'image',
            thumbnail: item.thumbnail || item.url
          });
        });
      }
      
      return res.status(200).json({
        success: true,
        username: result.username || 'instagram_user',
        caption: result.caption || '',
        likes: result.likes || 0,
        comments: result.comments || 0,
        taken_at: Math.floor(Date.now() / 1000),
        media: mediaList
      });
    }
    
    throw new Error('Fallback also failed');
    
  } catch (error) {
    return res.status(500).json({ 
      error: 'Gagal mengambil data Instagram',
      suggestion: 'Pastikan link valid dan postingan publik. Coba lagi nanti.',
      details: error.message
    });
  }
}