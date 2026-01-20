/**
 * Utility to convert old IP URLs to production domain
 * Replaces hardcoded IP addresses with aegislive.com
 */

export const convertUrlToDomain = (url: string | null | undefined): string => {
  if (!url) return "";
  
  // Convert old IP addresses to production domain
  const oldIpPatterns = [
    /http:\/\/151\.243\.116\.51:3000\//gi,
    /http:\/\/151\.243\.116\.51:3002\//gi,
    /http:\/\/192\.168\.0\.69:3005\//gi,
  ];
  
  let convertedUrl = url;
  oldIpPatterns.forEach(pattern => {
    convertedUrl = convertedUrl.replace(pattern, 'https://aegislive.com/');
  });
  
  return convertedUrl;
};

/**
 * Convert image URL and handle errors gracefully
 */
export const getImageUrl = (url: string | null | undefined, fallback: string = '/default-avatar.svg'): string => {
  const converted = convertUrlToDomain(url);
  return converted || fallback;
};
