export function isAllowedProxyPath(pathSegments: string[] | undefined): boolean {
  if (!Array.isArray(pathSegments) || pathSegments.length === 0) {
    return false;
  }

  for (const segment of pathSegments) {
    if (!segment || segment === '.' || segment === '..' || segment.includes('..')) {
      return false;
    }
  }

  const joined = pathSegments.join('/');
  return (
    joined.startsWith('v1/') ||
    joined === 'incidents' ||
    joined.startsWith('incidents/') ||
    joined === 'alerts' ||
    joined.startsWith('alerts/')
  );
}
