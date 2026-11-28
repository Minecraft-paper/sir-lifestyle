export function signInReturnUrl(location) {
  const url=new URL(location.origin);
  url.pathname=location.pathname;
  url.search=location.search;
  return url.href;
}

export async function loadAuthOptions(config,fetcher=fetch) {
  const response=await fetcher(config.supabaseUrl.replace(/\/+$/,'')+'/auth/v1/settings',{
    headers:{apikey:config.supabaseAnonKey},signal:AbortSignal.timeout(6000),
  });
  if(!response.ok) throw new Error('Sign-in is temporarily unavailable. Please try again.');
  const {external={}}=await response.json();
  return {google:external.google===true,email:external.email===true,phone:external.phone===true,emailTeamOnly:config.authEmailTeamOnly===true};
}
