import {useEffect, useState, FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {signIn, confirmSignIn, signOut, fetchAuthSession} from 'aws-amplify/auth';
import {uploadData, remove} from 'aws-amplify/storage';
import {ready, remember, models, useList, Media, mediaUrl} from './lib';
import {courses as defaultCourses} from './config/siteConfig';
import {site, about} from './config/siteConfig';


const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4'
};

function check(f: File) {
  if (!EXT[f.type]) {
    return 'Use a JPG, PNG, WebP or MP4 file.';
  }

  if (f.size <= 0) {
    return 'The selected file is empty.';
  }

  const max = f.type === 'video/mp4' ? 50 : 5;

  if (f.size > max * 1024 * 1024) {
    return `File is over ${max} MB.`;
  }

  return '';
}

async function upload(f: File) {
  const validationError = check(f);

  if (validationError) {
    throw new Error(validationError);
  }

  const path = `media/${crypto.randomUUID()}.${EXT[f.type]}`;

  try {
    await uploadData({
      path,
      data: f,
      options: {
        contentType: f.type
      }
    }).result;

    return path;
  } catch (error) {
    try {
      await remove({path});
    } catch {
      console.warn('Failed upload cleanup requires attention:', path);
    }

    throw error;
  }
}

const ok = (r: any) => {
  if (r.errors?.length) {
    throw new Error(r.errors[0].message || 'Operation failed.');
  }

  if (!r.data) {
    throw new Error('The operation returned no data.');
  }

  return r.data;
};

function SignIn({done}: {done: () => void}) {
  const [show, setShow] = useState(false), [fresh, setFresh] = useState(false), [msg, setMsg] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg('');
    const f = new FormData(e.currentTarget);
    try {
      let r;
      if (fresh) r = await confirmSignIn({challengeResponse: String(f.get('next'))});
      else { remember(f.has('keep')); r = await signIn({username: String(f.get('user')).trim(), password: String(f.get('pass'))}); }
      if (r.isSignedIn) done();
      else if (r.nextStep.signInStep === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED') setFresh(true);
      else setMsg('This account needs attention in the Cognito console.');
    } catch { setMsg(fresh ? 'Password not accepted. Use 8+ characters with upper and lower case, a number and a symbol.' : 'Sign-in failed. Check your username and password.'); }
  }
  return <div className="flex min-h-screen flex-col bg-navy">
    <div className="flex flex-1 flex-col items-center justify-center py-10 text-white">
      <div className="grid h-20 w-20 place-items-center rounded-2xl bg-white text-4xl font-black text-navy shadow-md">M</div>
      <h1 className="mt-3 text-3xl font-extrabold">MAKS</h1><p>Educational Academy</p>
    </div>
    <form onSubmit={submit} className="rounded-t-[28px] bg-white p-7"><div className="mx-auto max-w-sm space-y-4">
      <h2 className="text-2xl font-bold text-navy">Sign in</h2>
      {fresh ? <input key="next" className="field" name="next" type="password" aria-label="New password" placeholder="Choose a new password" autoComplete="new-password"/> : <>
        <input className="field" name="user" aria-label="Username" placeholder="Username (email)" autoComplete="username" required/>
        <div className="relative"><input className="field pr-16" name="pass" type={show ? 'text' : 'password'} aria-label="Password" placeholder="Password" autoComplete="current-password" required/>
          <button type="button" className="absolute right-3 top-3 text-btn" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div>
        <label className="flex gap-2"><input type="checkbox" name="keep"/>Keep me signed in</label></>}
      {msg && <p role="alert" className="text-red-700">{msg}</p>}
      <button className="btn w-full" disabled={!ready}>Sign in</button>
      <p className="text-center text-sm text-slate-500">{ready ? 'For the academy owner only.' : 'Sign-in works after the AWS backend is deployed.'}</p>
      <Link to="/" className="block text-center text-sm underline">Back to website</Link>
    </div></form>
  </div>;
}


function Manager({kind}: {kind: 'MediaGallery' | 'Achievements'}) {
  const {items, status, load} = useList(kind);
  const gallery = kind === 'MediaGallery';

  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState('');
  const [edit, setEdit] = useState<any>();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }

    const u = URL.createObjectURL(file);
    setUrl(u);

    return () => URL.revokeObjectURL(u);
  }, [file]);

  function pick(f?: File) {
    if (!f) return;

    const e = check(f) ||
      (!gallery && f.type === 'video/mp4' ? 'Choose a photo.' : '');

    setMsg(e);
    setFile(e ? undefined : f);
  }

  function cancelEdit() {
    setEdit(undefined);
    setFile(undefined);
    setMsg('');
  }

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setMsg('');

    try {
      await job();
      await load();
    } catch {
      setMsg('That did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const form = e.currentTarget;
    const v: any = Object.fromEntries(new FormData(form));

    delete v.file;

    if (gallery && !edit && !file) {
      setMsg('Choose a file first.');
      return;
    }

    run(async () => {
      let newPath: string | undefined;

      try {
        if (file) newPath = await upload(file);

        if (gallery) {
          if (newPath) {
            v.path = newPath;
            v.type = file!.type === 'video/mp4' ? 'video' : 'image';
          }

          ok(await (
            edit
              ? models()[kind].update({id: edit.id, ...v})
              : models()[kind].create(v)
          ));
        } else {
          if (newPath) v.photoPath = newPath;

          ok(await (
            edit
              ? models()[kind].update({id: edit.id, ...v})
              : models()[kind].create(v)
          ));
        }

        const oldPath = edit && (
          gallery ? edit.path : edit.photoPath
        );

        if (newPath && oldPath) {
          try {
            await remove({path: oldPath});
          } catch {
            console.warn('Old media could not be removed:', oldPath);
          }
        }

        form.reset();
        setFile(undefined);
        setEdit(undefined);
        setMsg('');
      } catch (error) {
        if (newPath) {
          try {
            await remove({path: newPath});
          } catch {
            console.warn('Unused uploaded media could not be removed:', newPath);
          }
        }

        throw error;
      }
    });
  }

  const del = (i: any) =>
    confirm('Delete this item?') &&
    run(async () => {
      ok(await models()[kind].delete({id: i.id}));

      const path = i.path || i.photoPath;

      if (path) {
        try {
          await remove({path});
        } catch {
          console.warn('Deleted record, but media cleanup failed:', path);
        }
      }

      if (edit?.id === i.id) cancelEdit();
    });

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">
        {gallery ? 'Classroom photos and videos' : 'Achievements and toppers'}
      </h2>

      <form
        key={edit?.id ?? 'new'}
        onSubmit={save}
        className="card space-y-3"
      >
        {(gallery
          ? [['caption', 'Caption']]
          : [
              ['name', 'Student name'],
              ['className', 'Class'],
              ['score', 'Score'],
              ['title', 'Title']
            ]
        ).map(([n, l]) => (
          <input
            key={n}
            className="field"
            name={n}
            aria-label={l}
            placeholder={l}
            maxLength={120}
            required={n === 'name'}
            defaultValue={edit?.[n] ?? ''}
          />
        ))}

        <label
          className="block rounded-xl border-2 border-dashed p-5"
          onDragOver={e => e.preventDefault()}
          onDrop={e => {
            e.preventDefault();
            pick(e.dataTransfer.files[0]);
          }}
        >
          {edit
            ? 'Choose a replacement file (optional)'
            : 'Drop a file here or choose one'}

          <input
            type="file"
            name="file"
            accept={gallery ? Object.keys(EXT).join(',') : 'image/jpeg,image/png,image/webp'}
            onChange={e => pick(e.target.files?.[0])}
          />
        </label>

        
{edit && !file && (gallery ? edit.path : edit.photoPath) && (
  <div className="space-y-2">
    <p className="text-sm font-medium text-slate-600">
      Current {gallery ? 'media' : 'student photo'}
    </p>

    {gallery
      ? <Media m={edit} />
      : <img
          src={mediaUrl(edit.photoPath)}
          alt={edit.name || 'Student photo'}
          className="max-h-48 rounded-xl object-cover"
        />
    }

    <p className="text-xs text-slate-500">
      Existing file will be kept unless you choose a replacement.
    </p>
  </div>
)}


        {url && (
          file!.type === 'video/mp4'
            ? <video src={url} controls className="max-h-48" />
            : <img src={url} alt="Preview" className="max-h-48" />
        )}

        {msg && (
          <p role="alert" className="text-red-700">{msg}</p>
        )}

        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={busy}>
            {busy ? 'Saving…' : edit ? 'Save changes' : 'Publish'}
          </button>

          {edit && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={cancelEdit}
            >
              Cancel editing
            </button>
          )}
        </div>
      </form>

      <p>{status}</p>

      {items.map(i => (
        <div key={i.id} className="card flex items-center gap-3">
          {gallery && (
            <div className="w-32">
              <Media m={i} />
            </div>
          )}

          <span className="flex-1">
            {gallery
              ? i.caption
              : `${i.name}, ${i.className ?? ''} ${i.score ?? ''}`}
          </span>

          <button
            disabled={busy}
            onClick={() => {
              setEdit(i);
              setFile(undefined);
              setMsg('');
            }}
          >
            Edit
          </button>

          <button
            className="text-red-700"
            disabled={busy}
            onClick={() => del(i)}
          >
            Delete
          </button>
        </div>
      ))}
    </section>
  );
}



function CoursesManager() {
  const {items, status, load} = useList('Courses');
  const [edit, setEdit] = useState<any>();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const categories = [
    'Nursery & Elementary',
    'State Board',
    'CBSE',
    'Higher Secondary',
    'Languages',
    'ICSE Exam Prep',
    'Special Coaching'
  ];

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setMsg('');

    try {
      await job();
      await load();
    } catch {
      setMsg('Could not save this course. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const form = e.currentTarget;
    const v: any = Object.fromEntries(new FormData(form));

    run(async () => {
      ok(await (
        edit
          ? models().Courses.update({id: edit.id, ...v})
          : models().Courses.create(v)
      ));

      form.reset();
      setEdit(undefined);
    });
  }

  function del(course: any) {
    if (!confirm(`Delete "${course.name}"?`)) return;

    run(async () => {
      ok(await models().Courses.delete({id: course.id}));

      if (edit?.id === course.id) setEdit(undefined);
    });
  }

  async function importExistingCourses() {
  if (status !== '' && status !== 'Nothing published yet.') {
    setMsg('Courses could not be loaded. Please refresh before importing.');
    return;
  }

  await run(async () => {
    const existing = new Set(
      items.map(course =>
        String(course.name).trim().toLowerCase()
      )
    );

    let imported = 0;

    for (const course of defaultCourses) {
      const key = course.name.trim().toLowerCase();

      if (existing.has(key)) continue;

      ok(await models().Courses.create({
        name: course.name,
        group: course.group,
        classes: course.classes,
        subjects: course.subjects,
        fee: course.fee,
      }));

      existing.add(key);
      imported++;
    }

    setMsg(
      imported > 0
        ? `Successfully imported ${imported} courses.`
        : 'All existing courses are already imported.'
    );
  });
}

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Courses management</h2>

<button
  type="button"
  className="btn"
  disabled={busy || status === 'Loading…'}
  onClick={importExistingCourses}
>
  Import existing 8 courses
</button>

      <form
        key={edit?.id ?? 'new-course'}
        onSubmit={save}
        className="card space-y-3"
      >
        <input
          className="field"
          name="name"
          placeholder="Course name"
          aria-label="Course name"
          maxLength={120}
          defaultValue={edit?.name ?? ''}
          required
        />

        <select
          className="field"
          name="group"
          aria-label="Course category"
          defaultValue={edit?.group ?? ''}
          required
        >
          <option value="" disabled>Select category</option>
          {categories.map(category => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>

        <input
          className="field"
          name="classes"
          placeholder="Grades or student level"
          aria-label="Grades or student level"
          maxLength={120}
          defaultValue={edit?.classes ?? ''}
        />

        <textarea
          className="field"
          name="subjects"
          placeholder="Syllabus and subjects"
          aria-label="Syllabus and subjects"
          maxLength={3000}
          rows={5}
          defaultValue={edit?.subjects ?? ''}
        />

        <input
          className="field"
          name="fee"
          placeholder="Fee information (optional)"
          aria-label="Fee information"
          maxLength={120}
          defaultValue={edit?.fee ?? ''}
        />

        {msg && <p role="alert" className="text-red-700">{msg}</p>}

        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={busy}>
            {busy ? 'Saving…' : edit ? 'Save changes' : 'Add course'}
          </button>

          {edit && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => {
                setEdit(undefined);
                setMsg('');
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <p>{status}</p>

      {items.map(course => (
        <article key={course.id} className="card space-y-2">
          <h3 className="font-bold">{course.name}</h3>
          <p className="text-sm text-slate-600">
            {course.group} · {course.classes}
          </p>
          <p>{course.subjects}</p>
          {course.fee && <p>Fee: {course.fee}</p>}

          <div className="flex gap-3">
            <button
              disabled={busy}
              onClick={() => {
                setEdit(course);
                setMsg('');
              }}
            >
              Edit
            </button>

            <button
              className="text-red-700"
              disabled={busy}
              onClick={() => del(course)}
            >
              Delete
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}



function WebsiteContentManager() {
  const {items, status, load} = useList('WebsiteContent');

  const [form, setForm] = useState({
    name: site.name,
    tagline: site.tagline,
    history: about.history,
    mission: about.mission,
    vision: about.vision,
    homepageHighlights: '',
    address: site.address,
    phone: site.phone,
    whatsapp: site.whatsapp,
    email: site.email,
    openingHours: JSON.stringify(site.hours, null, 2),
    mapUrl: site.mapUrl,
    socialLinks: JSON.stringify(site.social, null, 2),
  });

  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  function safeJson(value: string | null | undefined, fallback: unknown) {
    if (!value) return fallback;

    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }

  useEffect(() => {
    if (status === 'Loading…' || status.startsWith('Could not')) return;

    const mainRecords = items.filter(item => item.key === 'main');

    if (mainRecords.length > 1) {
      setMsg('Multiple main content records found. Please resolve duplicates before saving.');
      return;
    }

    if (!mainRecords.length) return;

    const saved = mainRecords[0];

    const hours = safeJson(saved.openingHours, site.hours);
    const social = safeJson(saved.socialLinks, site.social);

    setForm({
      name: saved.name ?? site.name,
      tagline: saved.tagline ?? site.tagline,
      history: saved.history ?? about.history,
      mission: saved.mission ?? about.mission,
      vision: saved.vision ?? about.vision,
      homepageHighlights: saved.homepageHighlights ?? '',
      address: saved.address ?? site.address,
      phone: saved.phone ?? site.phone,
      whatsapp: saved.whatsapp ?? site.whatsapp,
      email: saved.email ?? site.email,
      openingHours: JSON.stringify(hours, null, 2),
      mapUrl: saved.mapUrl ?? site.mapUrl,
      socialLinks: JSON.stringify(social, null, 2),
    });

    if (
      saved.openingHours && JSON.stringify(hours) !== saved.openingHours ||
      saved.socialLinks && JSON.stringify(social) !== saved.socialLinks
    ) {
      setMsg('Some saved JSON was invalid. Default values were loaded. Review before saving.');
    }
  }, [items, status]);

  function field(name: keyof typeof form, value: string) {
    setForm(current => ({...current, [name]: value}));
  }

  function validWebUrl(value: string) {
    if (!value.trim()) return true;

    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (busy) return;

    setBusy(true);
    setMsg('');

    try {
      if (status.startsWith('Could not') || status === 'Loading…') {
        throw new Error('Website content has not loaded. Refresh before saving.');
      }

      const mainRecords = items.filter(item => item.key === 'main');

      if (mainRecords.length > 1) {
        throw new Error('Duplicate main content records found. Resolve them before saving.');
      }

      const hours = JSON.parse(form.openingHours);
      const social = JSON.parse(form.socialLinks);

      if (
        !Array.isArray(hours) ||
        !hours.every(row =>
          Array.isArray(row) &&
          row.length === 2 &&
          row.every(value =>
            typeof value === 'string' &&
            value.trim().length > 0
          )
        )
      ) {
        throw new Error('Opening hours must be an array of two non-empty text values per row.');
      }

      if (
        !social ||
        typeof social !== 'object' ||
        Array.isArray(social) ||
        !Object.entries(social).every(([key, value]) =>
          typeof key === 'string' &&
          typeof value === 'string' &&
          validWebUrl(value)
        )
      ) {
        throw new Error('Social links must be an object containing valid HTTP or HTTPS URLs.');
      }

      const data = {
        key: 'main',
        name: form.name.trim(),
        tagline: form.tagline.trim(),
        history: form.history.trim(),
        mission: form.mission.trim(),
        vision: form.vision.trim(),
        homepageHighlights: form.homepageHighlights.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim(),
        email: form.email.trim(),
        openingHours: JSON.stringify(hours),
        mapUrl: form.mapUrl.trim(),
        socialLinks: JSON.stringify(social),
      };

      if (!data.name || !data.address || !data.phone || !data.email) {
        throw new Error('Name, address, phone and email are required.');
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        throw new Error('Enter a valid email address.');
      }

      if (!validWebUrl(data.mapUrl)) {
        throw new Error('Google Maps URL must use HTTP or HTTPS.');
      }

      if (
        data.phone.length > 30 ||
        data.whatsapp.length > 30
      ) {
        throw new Error('Phone or WhatsApp number is too long.');
      }

      const current = mainRecords[0];

      if (current) {
        ok(await models().WebsiteContent.update({
          id: current.id,
          ...data,
        }));
      } else {
        ok(await models().WebsiteContent.create(data));
      }

      await load();
      setMsg('Website content saved successfully.');
    } catch (error) {
      setMsg(
        error instanceof Error
          ? error.message
          : 'Could not save website content. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Website Content Management</h2>

      <form onSubmit={save} className="card space-y-4">
        <h3 className="font-bold">Academy Information</h3>

        <input className="field" aria-label="Academy name"
          placeholder="Academy name" value={form.name}
          onChange={e => field('name', e.target.value)} maxLength={120} required />

        <textarea className="field" aria-label="Tagline"
          placeholder="Tagline" value={form.tagline}
          onChange={e => field('tagline', e.target.value)} maxLength={500} />

        <h3 className="font-bold">About Us</h3>

        <textarea className="field" aria-label="History"
          placeholder="Academy history" rows={5} value={form.history}
          onChange={e => field('history', e.target.value)} maxLength={5000} />

        <textarea className="field" aria-label="Mission"
          placeholder="Mission" rows={3} value={form.mission}
          onChange={e => field('mission', e.target.value)} maxLength={3000} />

        <textarea className="field" aria-label="Vision"
          placeholder="Vision" rows={3} value={form.vision}
          onChange={e => field('vision', e.target.value)} maxLength={3000} />

        <h3 className="font-bold">Homepage Highlights</h3>

        <textarea className="field" aria-label="Homepage highlights"
          placeholder="Homepage highlights" rows={4}
          value={form.homepageHighlights}
          onChange={e => field('homepageHighlights', e.target.value)}
          maxLength={3000} />

        <h3 className="font-bold">Contact Information</h3>

        <input className="field" aria-label="Address"
          placeholder="Address" value={form.address}
          onChange={e => field('address', e.target.value)} maxLength={500} required />

        <input className="field" aria-label="Phone"
          placeholder="Phone number" value={form.phone}
          onChange={e => field('phone', e.target.value)} maxLength={30} required />

        <input className="field" aria-label="WhatsApp"
          placeholder="WhatsApp number" value={form.whatsapp}
          onChange={e => field('whatsapp', e.target.value)} maxLength={30} />

        <input className="field" aria-label="Email"
          type="email" placeholder="Email" value={form.email}
          onChange={e => field('email', e.target.value)} maxLength={254} required />

        <input className="field" aria-label="Google Maps URL"
          placeholder="Google Maps URL" value={form.mapUrl}
          onChange={e => field('mapUrl', e.target.value)} maxLength={1000} />

        <h3 className="font-bold">Opening Hours</h3>

        <textarea className="field" aria-label="Opening hours JSON"
          placeholder="Opening hours (JSON format)" rows={4}
          value={form.openingHours}
          onChange={e => field('openingHours', e.target.value)} />

        <h3 className="font-bold">Social Media Links</h3>

        <textarea className="field" aria-label="Social links JSON"
          placeholder="Social links (JSON format)" rows={4}
          value={form.socialLinks}
          onChange={e => field('socialLinks', e.target.value)} />

        {msg && (
          <p role="status" aria-live="polite"
            className={msg.includes('successfully') ? 'text-green-700' : 'text-red-700'}>
            {msg}
          </p>
        )}

        <button className="btn" disabled={busy}>
          {busy ? 'Saving…' : 'Save Website Content'}
        </button>
      </form>
    </section>
  );
}




function AdmissionEnquiriesManager() {
  const {items, status, load} = useList('AdmissionEnquiries');
  const {
  items: statusItems,
  load: loadStatuses,
  loaded: statusesLoaded
} = useList('AdmissionEnquiryStatuses');

  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    await Promise.all([load(), loadStatuses()]);
  }

  async function updateStatus(
    item: any,
    nextStatus: 'PENDING' | 'CONTACTED'
  ) {
    if (busy) return;

    setBusy(true);
    setMsg('');

    try {
      const existing = statusItems.find(
        (s: any) => s.enquiryId === item.id
      );

      const result = existing
        ? await models().AdmissionEnquiryStatuses.update({
            id: existing.id,
            status: nextStatus
          })
        : await models().AdmissionEnquiryStatuses.create({
    id: item.id,
    enquiryId: item.id,
    status: nextStatus
  });

      if (result.errors?.length || !result.data) {
        throw new Error('Could not update enquiry status.');
      }

      await refresh();
      setMsg('Enquiry status updated.');
    } catch {
      setMsg('Could not update enquiry. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteEnquiry(item: any) {
    if (busy) return;

    if (!window.confirm('Delete this admission enquiry permanently?')) {
      return;
    }

    setBusy(true);
    setMsg('');

    try {
      const result = await models().AdmissionEnquiries.delete({
        id: item.id
      });

      if (result.errors?.length) {
        throw new Error('Could not delete enquiry.');
      }

      const existing = statusItems.filter(
        (s: any) => s.enquiryId === item.id
      );

      for (const record of existing) {
        const statusResult =
          await models().AdmissionEnquiryStatuses.delete({
            id: record.id
          });

        if (statusResult.errors?.length) {
          throw new Error('Could not remove enquiry status.');
        }
      }

      await refresh();
      setMsg('Enquiry deleted.');
    } catch {
      await refresh();
      setMsg('Could not complete deletion. Please refresh and check.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          Admission Enquiries ({items.length})
        </h2>

        <button
          type="button"
          className="btn"
          onClick={refresh}
          disabled={busy}
        >
          Refresh
        </button>
      </div>

      {msg && (
        <p role="status" className="text-sm">
          {msg}
        </p>
      )}

      {status && (
        <p className="text-slate-600">{status}</p>
      )}

      {items.map(item => {
        const statusRecord = statusItems.find(
          (s: any) => s.enquiryId === item.id
        );

        const currentStatus = statusRecord?.status ?? 'PENDING';

        return (
          <article key={item.id} className="card space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-bold">{item.studentName}</h3>

              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm">
                {currentStatus}
              </span>
            </div>

            <p>
              <strong>Parent phone:</strong>{' '}
              <a className="underline" href={`tel:+91${item.parentPhone}`}>
                {item.parentPhone}
              </a>
            </p>

            <p><strong>Grade:</strong> {item.studentClass}</p>
            <p><strong>Board:</strong> {item.board}</p>
            <p><strong>Course:</strong> {item.course || 'Not specified'}</p>

            {item.message && (
              <p className="whitespace-pre-wrap">
                <strong>Message:</strong> {item.message}
              </p>
            )}

            <p className="text-sm text-slate-500">
              Submitted: {item.createdAt
                ? new Date(item.createdAt).toLocaleString('en-IN')
                : 'Date unavailable'}
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn"
                disabled={busy || !statusesLoaded || currentStatus === 'CONTACTED'}
                onClick={() => updateStatus(item, 'CONTACTED')}
              >
                Mark Contacted
              </button>

              <button
                type="button"
                className="btn"
                disabled={busy || !statusesLoaded || currentStatus === 'PENDING'}
                onClick={() => updateStatus(item, 'PENDING')}
              >
                Mark Pending
              </button>

              <button
                type="button"
                className="btn"
                disabled={busy || !statusesLoaded}
                onClick={() => deleteEnquiry(item)}
              >
                Delete
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}



function AdminDashboard() {
  const {items: coursesList, status: coursesStatus} = useList('Courses');
  const {items: galleryList, status: galleryStatus} = useList('MediaGallery');
  const {items: achievementsList, status: achievementsStatus} = useList('Achievements');
  const {items: enquiriesList, status: enquiriesStatus} = useList('AdmissionEnquiries');
  const {items: enquiryStatuses, status: enquiryStatusesStatus} = useList('AdmissionEnquiryStatuses');

  const statuses = [
    coursesStatus,
    galleryStatus,
    achievementsStatus,
    enquiriesStatus,
    enquiryStatusesStatus
  ];

  const loading = statuses.some(status => status === 'Loading…');

  const failed = statuses.some(status =>
    status.includes('Could not load')
  );

  const pending = enquiriesList.filter(enquiry => {
    const record = enquiryStatuses.find(
      status => status.enquiryId === enquiry.id
    );

    return !record || record.status === 'PENDING';
  }).length;

  const stats = [
    {label: 'Total Courses', value: coursesList.length},
    {label: 'Gallery Items', value: galleryList.length},
    {label: 'Achievements', value: achievementsList.length},
    {label: 'Total Enquiries', value: enquiriesList.length},
    {label: 'Pending Enquiries', value: pending}
  ];

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Dashboard</h2>

      {failed ? (
        <p role="alert" className="text-red-700">
          Some dashboard information could not be loaded. Refresh the page to try again.
        </p>
      ) : loading ? (
        <p className="text-slate-600">Loading dashboard…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {stats.map(stat => (
            <div key={stat.label} className="card">
              <p className="text-sm text-slate-600">{stat.label}</p>
              <p className="mt-2 text-3xl font-bold text-navy">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}



export default function Owner() {
  const [state, setState] = useState<'wait' | 'out' | 'in'>('wait');

  async function verify() {
    if (!ready) return setState('out');

    try {
      const {tokens} = await fetchAuthSession();
      const groups = (
        tokens?.accessToken.payload['cognito:groups'] ?? []
      ) as string[];

      if (groups.includes('ADMINS')) return setState('in');

      if (tokens) await signOut();
    } catch {
      // Treat as signed out.
    }

    setState('out');
  }

  useEffect(() => {
    verify();
  }, []);

  if (state === 'wait') {
    return <p className="p-6">Checking sign-in…</p>;
  }

  if (state === 'out') {
    return <SignIn done={verify}/>;
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-5">
      <div className="flex justify-between">
        <h1 className="text-2xl font-bold text-navy">
          Owner Portal
        </h1>

        <button
          className="btn"
          onClick={async () => {
            await signOut();
            setState('out');
          }}
        >
          Sign out
        </button>
      </div>
      <AdminDashboard/>
      <Manager kind="MediaGallery"/>
      <Manager kind="Achievements"/>
      <CoursesManager/>
      <WebsiteContentManager/>
      <AdmissionEnquiriesManager/>
    </main>
  );
}
