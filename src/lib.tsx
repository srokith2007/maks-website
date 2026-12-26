import {useCallback, useEffect, useRef, useState} from 'react';
import {Amplify} from 'aws-amplify';
import {fetchAuthSession} from 'aws-amplify/auth';
import {cognitoUserPoolsTokenProvider} from 'aws-amplify/auth/cognito';
import {defaultStorage, sessionStorage} from 'aws-amplify/utils';
import {generateClient} from 'aws-amplify/data';

const found = import.meta.glob('../amplify_outputs.json', {eager: true, import: 'default'});
const outputs: any = Object.values(found)[0];
if (outputs) Amplify.configure(outputs);
export const ready = !!outputs;

export function remember(keep?: boolean) {
  if (keep !== undefined) localStorage.setItem('keep', keep ? '1' : '0');
  cognitoUserPoolsTokenProvider.setKeyValueStorage(localStorage.getItem('keep') === '0' ? sessionStorage : defaultStorage);
}
remember();

export const models = () => (generateClient() as any).models;
export const mediaUrl = (path: string) => `${outputs?.custom?.mediaUrl}/${path}`;

export function useList(model: 'MediaGallery' | 'Achievements' | 'Courses' | 'WebsiteContent' | 'AdmissionEnquiries') {
  const [items, setItems] = useState<any[]>([]);
  const [status, setStatus] = useState('Loading…');
  const load = useCallback(async () => {
    try {
      if (!ready) throw new Error();
      const {tokens} = await fetchAuthSession();
      const all: any[] = [];
      let nextToken: string | undefined;
      do {
        const r = await models()[model].list({authMode: tokens ? 'userPool' : 'identityPool', nextToken});
        if (r.errors) throw new Error();
        all.push(...r.data); nextToken = r.nextToken;
      } while (nextToken);
      setItems(all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setStatus(all.length ? '' : 'Nothing published yet.');
    } catch { setStatus('Could not load this right now. Please try again later.'); }
  }, [model]);
  useEffect(() => { load(); }, [load]);
  return {items, status, load};
}

export const Media = ({m}: {m: any}) => m.type === 'video'
  ? <video controls preload="none" className="w-full rounded-xl" src={mediaUrl(m.path)}/>
  : <img loading="lazy" className="aspect-video w-full rounded-xl object-cover" src={mediaUrl(m.path)} alt={m.caption || 'Classroom photo'}/>;

export function Reveal({children}: {children: React.ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('on'); io.disconnect(); } }, {rootMargin: '0px 0px -40px'});
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className="reveal">{children}</div>;
}
