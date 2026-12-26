import {lazy, Suspense, useEffect, useRef, useState, FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter, Routes, Route, NavLink, Link, useLocation, useSearchParams} from 'react-router-dom';
import {Lock, MessageCircle, Instagram, Linkedin, Facebook, Play} from 'lucide-react';
import {site, courses, popular, wa} from './config/siteConfig';
import {Reveal, Media, useList, models} from './lib';
import {About, Results, Toppers, Testimonials} from './pages';
import './index.css';
const Owner = lazy(() => import('./Owner'));

const ext = {target: '_blank', rel: 'noopener noreferrer'};
const H = ({children}: {children: string}) => <h2 className="mb-6 mt-14 text-3xl font-bold tracking-tight text-navy">{children}</h2>;
const Quiet = ({to, children}: {to: string; children: string}) => <Link to={to} className="font-semibold text-btn hover:underline">{children} →</Link>;
const Logo = () => <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-2xl font-black text-navy shadow-md">M</span>;
const syllabus = (name: string) => `/courses?open=${encodeURIComponent(name)}`;


function Courses() {
  const [tab, setTab] = useState('All');
  const open = useSearchParams()[0].get('open');
  const {items} = useList('Courses');

  // Use DynamoDB courses when available.
  // Keep the existing courses as a fallback until the database is populated.
  const courseList = items.length
    ? [...items].sort((a, b) => {
        const aIndex = courses.findIndex(c => c.name === a.name);
        const bIndex = courses.findIndex(c => c.name === b.name);

        return (aIndex < 0 ? 9999 : aIndex) -
               (bIndex < 0 ? 9999 : bIndex);
      })
    : courses;

  return <>
    <H>Courses and classes</H>

    <div className="mb-6 flex flex-wrap gap-2">{[
      'All',
      'Nursery & Elementary',
      'State Board',
      'CBSE',
      'Higher Secondary',
      'Languages',
      'ICSE Exam Prep',
      'Special Coaching'
    ].map(t =>
      <button
        key={t}
        aria-pressed={tab === t}
        onClick={() => setTab(t)}
        className={`rounded-full border px-4 py-2 ${tab === t ? 'bg-navy text-white' : ''}`}
      >
        {t}
      </button>
    )}</div>

    <div className="grid items-start gap-5 md:grid-cols-2">
      {courseList
        .filter(c => tab === 'All' || c.group === tab)
        .map(c =>
          <article key={c.id ?? c.name} className="card">
            <h3 className="text-lg font-bold">{c.name}</h3>

            <p className="mt-1 text-slate-600">{c.classes}</p>

            <details className="my-3" open={open === c.name}>
              <summary className="cursor-pointer font-semibold">
                View syllabus
              </summary>
              <p className="mt-2">{c.subjects}</p>
            </details>

            <Quiet to={`/contact?course=${encodeURIComponent(c.name)}`}>
              Ask about admission
            </Quiet>
          </article>
        )}
    </div>
  </>;
}




function Contact() {
  const [err, setErr] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);

  const wanted = useSearchParams()[0].get('course');
  const {items} = useList('Courses');

  const courseList = items.length
    ? items
    : courses;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (busy) return;

    const f = new FormData(e.currentTarget);

    const get = (k: string, max: number) =>
      String(f.get(k) ?? '')
        .replace(/<[^>]*>|[<>]/g, '')
        .trim()
        .slice(0, max);

    const name = get('name', 60);
    const phone = get('phone', 10);
    const course = get('course', 60);
    const studentClass = get('studentClass', 20);
    const board = get('board', 40);
    const msg = get('msg', 500);

    if (name.length < 2) {
      setErr('Enter the student’s name.');
      return;
    }

    if (!studentClass) {
      setErr('Please select the student’s grade.');
      return;
    }

    if (!board) {
      setErr('Please select the student’s school board.');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setErr('Enter a 10-digit Indian mobile number.');
      return;
    }

    setErr('');
    setBusy(true);

    // Open a tab during the user interaction to avoid popup blocking.
    const whatsappWindow = window.open('', '_blank');

    try {
      const result = await models().AdmissionEnquiries.create(
        {
          studentName: name,
          parentPhone: phone,
          studentClass,
          board,
          course: course || undefined,
          message: msg || undefined
        },
        {
          authMode: 'identityPool'
        }
      );

      if (result.errors?.length || !result.data) {
        throw new Error('Could not save your enquiry. Please try again.');
      }

      const url = wa(`Admission enquiry
Student: ${name}
Parent phone: ${phone}
Grade: ${studentClass}
School Board: ${board}
Course: ${course}
${msg}`);

      setLink(url);

      if (whatsappWindow) {
        whatsappWindow.location.href = url;
      }
    } catch (error) {
      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.close();
      }

      setErr(
        error instanceof Error
          ? error.message
          : 'Could not submit your enquiry. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  return <>
    <H>Contact and admission</H>

    <div className="grid gap-6 md:grid-cols-2">
      {link ? (
        <div className="card">
          <p>Your enquiry has been saved successfully.</p>
          <p className="mt-2">
            Press Send in WhatsApp to complete your enquiry.
          </p>
          <a
            className="mt-3 block underline"
            href={link}
            {...ext}
          >
            Didn’t open? Try again
          </a>
        </div>
      ) : (
        <form
          onSubmit={submit}
          className="card space-y-3"
          noValidate
        >
          <input
            className="field"
            name="name"
            aria-label="Student name"
            placeholder="Student name"
            maxLength={60}
          />

          <select
            className="field"
            name="studentClass"
            aria-label="Student's Grade"
            defaultValue=""
            required
          >
            <option value="" disabled>
              Select Student's Grade
            </option>
            {[
              'Pre-KG',
              'LKG',
              'UKG',
              ...Array.from(
                {length: 12},
                (_, i) => `Grade ${i + 1}`
              )
            ].map(g => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          <select
            className="field"
            name="board"
            aria-label="School Board"
            defaultValue=""
            required
          >
            <option value="" disabled>
              Select School Board
            </option>
            <option value="Tamil Nadu State Board">
              Tamil Nadu State Board
            </option>
            <option value="CBSE">CBSE</option>
            <option value="ICSE">ICSE</option>
            <option value="Other">Other</option>
          </select>

          <input
            className="field"
            name="phone"
            aria-label="Phone Number"
            placeholder="Phone Number"
            inputMode="numeric"
            maxLength={10}
          />

          <select
            className="field"
            name="course"
            aria-label="Course"
            defaultValue={
              courseList.find(c => c.name === wanted)?.name ??
              courseList[0]?.name ??
              ''
            }
          >
            {courseList.map(c => (
              <option
                key={c.id ?? c.name}
                value={c.name}
              >
                {c.name}
              </option>
            ))}
          </select>

          <textarea
            className="field"
            name="msg"
            aria-label="Message"
            placeholder="Your question"
            maxLength={500}
          />

          {err && (
            <p role="alert" className="text-red-700">
              {err}
            </p>
          )}

          <button
            className="btn w-full"
            disabled={busy}
          >
            {busy ? 'Saving enquiry…' : 'Send enquiry on WhatsApp'}
          </button>
        </form>
      )}

      <div className="space-y-4">
        <p>{site.address}</p>

        <a className="btn" href={site.mapUrl} {...ext}>
          Get Directions
        </a>

        <table className="w-full text-left">
          <tbody>
            {site.hours.map(([d, h]) => (
              <tr key={d}>
                <th className="py-1 font-medium">{d}</th>
                <td>{h}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <iframe
          title="Map to Maks Educational Academy"
          className="h-64 w-full rounded-2xl"
          src="https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d971.6014243513729!2d80.20830007013555!3d13.073455144409738!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a5266a222b2a519%3A0x54b3b4e0fcce5596!5e0!3m2!1sen!2sus!4v1798275263317!5m2!1sen!2sus"
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </div>
  </>;
}


function TourVideo() {
  const {items, status} = useList('MediaGallery');
  const video = items.find(i => i.type === 'video');
  return video ? <Media m={video}/> : <p>{status === 'Loading…' ? status : 'A classroom tour video is coming soon.'}</p>;
}

function Hero() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return <header className="relative overflow-hidden text-white">
    <div aria-hidden className="kenburns absolute inset-0"/>
    <div aria-hidden className="absolute inset-0 bg-[#182857]/70"/>
    <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-[1.3fr_1fr] md:py-24">
      <div className="rise">
        <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">{site.name}</h1>
        <p className="my-6 text-xl font-semibold text-slate-200">Strong basics. Confident children.</p>
        <div className="flex flex-wrap items-center gap-3">
          <a className="rounded-xl bg-white px-6 py-3 font-semibold text-navy transition hover:bg-slate-100" href={wa('I would like to book a free demo class.')} {...ext}>Book a Free Demo</a>
          <Link className="rounded-xl border border-white/50 px-6 py-3 hover:bg-white/10" to="/courses">Explore Courses</Link>
        </div>
        <button className="mt-6 flex items-center gap-2 underline-offset-4 hover:underline" onClick={() => { setOpen(true); dialog.current?.showModal(); }}><Play size={18}/>Classroom Tour</button>
      </div>
      <div className="rise rounded-2xl bg-white p-7 text-navy shadow-2xl [animation-delay:.15s]">
        <Logo/>
        <ul className="mt-4 divide-y">{[['Small batches','Room for every question'],['Individual attention','Support at each child’s pace'],['Regular assessments','Gaps found early'],['Parent updates','You know how it’s going']].map(([a,b]) =>
          <li key={a} className="py-3"><b className="block">{a}</b><span className="text-sm text-slate-600">{b}</span></li>)}</ul>
      </div>
    </div>
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Classroom tour" className="w-[min(90vw,760px)] rounded-2xl p-5">
      <button className="mb-3 ml-auto block font-semibold" onClick={() => dialog.current?.close()}>Close</button>
      {open && <TourVideo/>}
    </dialog>
  </header>;
}



const Home = () => {
  const {items} = useList('Courses');

  const courseList = items.length
    ? items
    : courses;

  return <>
    <section className="grid gap-6 md:grid-cols-[1fr_2fr]">
      <h2 className="text-3xl font-bold tracking-tight text-navy">
        About Maks Educational Academy
      </h2>

      <div className="max-w-prose space-y-4 text-lg leading-relaxed text-slate-700">
        <p>
          Maks Educational Academy, located on 1st Main Road,
          Jagannatha Nagar, Arumbakkam, has over 21 years of
          experience in providing quality education. We offer
          coaching for Tamil Nadu State Board and CBSE students
          from Grades 1 to 12, along with nursery and pre-school
          education, ICSE exam training, Spoken English and
          Spoken Hindi classes.
        </p>

        <p>
          Our experienced tutors focus on building strong
          concepts through regular tests, small batches and
          individual attention. We also provide higher secondary
          subject coaching in Commerce, Accountancy, Mathematics,
          Physics, Chemistry and Biology, subject to availability.
        </p>

        <p>
          We believe parents play an important role in a child's
          education. Monthly parent meetings, marks sharing and
          SMS alerts help families stay informed about student
          progress.
        </p>

        <Quiet to="/about">Meet our faculty</Quiet>
      </div>
    </section>

    <Reveal>
      <H>Popular courses</H>
      <div className="grid gap-5 md:grid-cols-3">
        {popular.map(p => (
          <article key={p} className="card">
            <h3 className="mb-4 font-bold">{p}</h3>
            <Quiet to={syllabus(p)}>View Syllabus</Quiet>
          </article>
        ))}
      </div>
    </Reveal>

    <Reveal>
      <H>Our Academic Programs</H>
      <ul className="divide-y">
        {courseList.map(c => (
          <li key={c.id ?? c.name} className="flex flex-wrap justify-between gap-2 py-4">
            <span>
              <b>{c.name}</b>
              <span className="block text-sm text-slate-500">
                {c.classes}
              </span>
            </span>
            <Quiet to={syllabus(c.name)}>Learn More</Quiet>
          </li>
        ))}
      </ul>
    </Reveal>

    <Reveal>
      <H>Recent achievements</H>
      <Toppers limit={3}/>
      <Testimonials/>
    </Reveal>
  </>;
};


function Footer() {
  const icons: Record<string, typeof Instagram> = {Instagram, LinkedIn: Linkedin, Facebook};
  return <footer className="bg-navy px-5 py-12 pb-24 text-slate-200 md:pb-12"><div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-3">
    <div><Logo/><h2 className="mt-3 font-bold text-white">{site.name}</h2><p className="my-2 text-sm">{site.tagline}</p>
      <div className="flex gap-4"><a aria-label="WhatsApp" href={wa('Hello')} {...ext}><MessageCircle/></a>
        {Object.entries(site.social).map(([n,u]) => { const I = icons[n]; return u ? <a key={n} aria-label={n} href={u} {...ext}><I/></a> : <span key={n} title={`${n}: coming soon`} aria-label={`${n}: coming soon`} className="opacity-50"><I/></span>; })}</div></div>
    <div><h2 className="mb-3 font-bold text-white">Visit Us</h2><p><a className="hover:underline" href={site.mapUrl} {...ext}>{site.address}</a></p><p className="mt-3"><a href={`tel:+${site.whatsapp}`}>{site.phone}</a><br/><a href={`mailto:${site.email}`}>{site.email}</a></p></div>
    <div><h2 className="mb-3 font-bold text-white">Opening Hours</h2>{site.hours.map(([d,h]) => <p key={d}>{d}: {h}</p>)}</div>
  </div></footer>;
}

function App() {
  const {pathname} = useLocation();
  useEffect(() => {
  window.scrollTo(0, 0);
}, [pathname]);
  if (pathname === '/owner') return <Suspense fallback={<p className="p-6">Loading…</p>}><Owner/></Suspense>;
  return <div className="min-h-screen bg-navy">
    <nav className="sticky top-0 z-10 flex gap-5 bg-navy/95 px-5 py-4 text-sm text-white backdrop-blur md:text-base">
      {[['/','Home'],['/courses','Courses'],['/about','About'],['/results','Results'],['/contact','Contact']].map(([to,l]) => <NavLink key={to} to={to} className={({isActive}) => isActive ? 'underline underline-offset-8' : ''}>{l}</NavLink>)}
      <Link to="/owner" aria-label="Owner Portal" className="ml-auto"><Lock size={18}/></Link>
    </nav>
    {pathname === '/' ? <Hero/> : <h1 className="sr-only">{site.name}: {pathname.slice(1)}</h1>}
    <main className="relative rounded-t-[28px] bg-white px-5 py-14"><div className="mx-auto max-w-6xl">
      <Routes><Route path="/about" element={<About/>}/><Route path="/results" element={<Results/>}/><Route path="/courses" element={<Courses/>}/><Route path="/contact" element={<Contact/>}/><Route path="*" element={<Home/>}/></Routes>
    </div></main>
    <Footer/>
    <a aria-label="Chat on WhatsApp" className="fixed bottom-4 right-4 z-20 rounded-full bg-btn p-4 text-white shadow-lg md:hidden" href={wa('Hello')} {...ext}><MessageCircle/></a>
  </div>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><App/></BrowserRouter>);
