import {faculty, testimonials} from './config/siteConfig';
import {useList, Media, mediaUrl, useWebsiteContent} from './lib';
const H = ({children}: {children: string}) => <h2 className="mb-6 mt-14 text-3xl font-bold tracking-tight text-navy">{children}</h2>;

export const Testimonials = () => testimonials.length === 0 ? null : <>
  <H>From students and parents</H>
  <div className="grid gap-4 md:grid-cols-2">{testimonials.map(t => <blockquote key={t.by} className="card">{t.quote}<footer className="mt-2 font-semibold">{t.by}</footer></blockquote>)}</div></>;

export function Toppers({limit}: {limit?: number}) {
  const {items, status} = useList('Achievements');
  return <>{status && <p>{status}</p>}<div className="grid gap-4 sm:grid-cols-3">{items.slice(0, limit).map(a =>
    <article key={a.id} className="card">
      {a.photoPath && <img loading="lazy" className="mb-3 aspect-square w-full rounded-xl object-cover" src={mediaUrl(a.photoPath)} alt={a.name}/>}
      <h3 className="font-bold">{a.name}</h3><p>{a.className}</p><p className="text-2xl font-extrabold text-navy">{a.score}</p><p>{a.title}</p>
    </article>)}</div></>;
}

export const Results = () => <><H>Results and achievements</H><Toppers/><Testimonials/></>;

export function About() {
  const {items, status} = useList('MediaGallery');
  const {about: publicAbout} = useWebsiteContent();
  return <>
    <H>About us</H>{publicAbout.history && <p>{publicAbout.history}</p>}
    <p><b>Mission:</b> {publicAbout.mission}</p><p><b>Vision:</b> {publicAbout.vision}</p>
    <H>Faculty</H>{faculty.length === 0 && <p>Teacher profiles are coming soon.</p>}
    <div className="grid gap-4 sm:grid-cols-3">{faculty.map(f => <article key={f.name} className="card"><img loading="lazy" src={f.photo} alt={f.name} className="rounded-xl"/><h3 className="font-bold">{f.name}</h3><p>{f.qualifications}. {f.experience}. {f.subjects}</p></article>)}</div>
    <H>Classroom gallery</H>{status && <p>{status}</p>}
    <div className="grid gap-4 sm:grid-cols-3">{items.map(m => <figure key={m.id}><Media m={m}/><figcaption>{m.caption}</figcaption></figure>)}</div>
  </>;
}
