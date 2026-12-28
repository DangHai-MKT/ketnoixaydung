import SiteShell from '../../components/SiteShell';
import Script from 'next/script';
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <>
    <SiteShell>{children}</SiteShell>
    <Script
      id="google-adsense"
      async
      src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8178105295485678"
      crossOrigin="anonymous"
      strategy="afterInteractive"
    />
  </>;
}
