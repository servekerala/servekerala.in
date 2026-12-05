module.exports = (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({error: 'Method Not Allowed'});
  }

  // Automated third-party SERP checks are intentionally disabled in the free
  // ServeKerala SEO workflow. Use Search Console exports for first-party data.
  return res.status(410).json({
    success: false,
    error: 'SERP_SCANS_DISABLED',
    message: 'Automated SERP scans are disabled. Import Search Console or Semrush CSV data in the SEO dashboard.'
  });
};
