import {useCallback, useEffect, useRef, useState} from 'react';
import {Amplify} from 'aws-amplify';
import {fetchAuthSession} from 'aws-amplify/auth';
import {cognitoUserPoolsTokenProvider} from 'aws-amplify/auth/cognito';
import {defaultStorage, sessionStorage} from 'aws-amplify/utils';
import {generateClient} from 'aws-amplify/data';
import {about, site} from './config/siteConfig';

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
export const mutations = () => (generateClient() as any).mutations;
export const mediaUrl = (path: string) => `${outputs?.custom?.mediaUrl}/${path}`;


export function useList(model: 'MediaGallery' | 'Achievements' | 'Courses' | 'WebsiteContent' | 'AdmissionEnquiries' | 'AdmissionEnquiryStatuses') {
  const [items, setItems] = useState<any[]>([]);
  const [status, setStatus] = useState('Loading…');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setLoaded(false);
    setStatus('Loading…');

    try {
      if (!ready) throw new Error('Backend is not configured.');

      const {tokens} = await fetchAuthSession();
      const all: any[] = [];
      let nextToken: string | undefined;

      do {
        const r = await models()[model].list({
          authMode: tokens ? 'userPool' : 'identityPool',
          nextToken
        });

        if (r.errors?.length) {
          throw new Error('Could not load records.');
        }

        all.push(...(r.data ?? []));
        nextToken = r.nextToken;
      } while (nextToken);

      all.sort((a, b) =>
        (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
      );

      setItems(all);
      setStatus(all.length ? '' : 'Nothing published yet.');
      setLoaded(true);
    } catch {
      setStatus('Could not load this right now. Please try again later.');
      setLoaded(false);
    }
  }, [model]);

  useEffect(() => {
    load();
  }, [load]);

  return {items, status, loaded, load};
}


export const Media = ({m}: {m: any}) => m.type === 'video'
  ? <video controls preload="none" className="w-full rounded-xl" src={mediaUrl(m.path)}/>
  : <img loading="lazy" className="aspect-video w-full rounded-xl object-cover" src={mediaUrl(m.path)} alt={m.caption || 'Classroom photo'}/>;

export function useWebsiteContent() {
  const {items} = useList('WebsiteContent');
  const saved = items.find(item => item.key === 'main');

  const parse = (value: unknown, fallback: unknown) => {
    if (typeof value !== 'string') return fallback;

    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  };

  const savedHours = parse(saved?.openingHours, site.hours);
  const savedSocial = parse(saved?.socialLinks, site.social);

  return {
    site: {
      ...site,
      name: saved?.name ?? site.name,
      tagline: saved?.tagline ?? site.tagline,
      address: saved?.address ?? site.address,
      phone: saved?.phone ?? site.phone,
      whatsapp: saved?.whatsapp ?? site.whatsapp,
      email: saved?.email ?? site.email,
      mapUrl: saved?.mapUrl ?? site.mapUrl,
      hours: Array.isArray(savedHours) ? savedHours : site.hours,
      social: savedSocial &&
        typeof savedSocial === 'object' &&
        !Array.isArray(savedSocial)
        ? savedSocial
        : site.social
    },
    about: {
      history: saved?.history ?? about.history,
      mission: saved?.mission ?? about.mission,
      vision: saved?.vision ?? about.vision
    }
  };
}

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
