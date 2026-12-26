import {useEffect, useState, FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {signIn, confirmSignIn, signOut, fetchAuthSession} from 'aws-amplify/auth';
import {uploadData, remove} from 'aws-amplify/storage';
import {ready, remember, models, useList, Media} from './lib';

const EXT: Record<string, string> = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4'};
function check(f: File) {
  if (!EXT[f.type]) return 'Use a JPG, PNG, WebP or MP4 file.';
  const max = f.type === 'video/mp4' ? 50 : 5;
  return f.size > max * 1024 * 1024 ? `File is over ${max} MB.` : '';
}
async function upload(f: File) {
  const path = `media/${crypto.randomUUID()}.${EXT[f.type]}`;
  await uploadData({path, data: f, options: {contentType: f.type}}).result;
  return path;
}
const ok = (r: any) => { if (r.errors) throw new Error(r.errors[0].message); };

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
  const [file, setFile] = useState<File>(), [url, setUrl] = useState(''), [edit, setEdit] = useState<any>(), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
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
    const e = check(f) || (!gallery && f.type === 'video/mp4' ? 'Choose a photo.' : '');
    setMsg(e); setFile(e ? undefined : f);
  }
  async function run(job: () => Promise<void>) {
    setBusy(true); setMsg('');
    try { await job(); await load(); } catch { setMsg('That did not work. Please try again.'); }
    setBusy(false);
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, v: any = Object.fromEntries(new FormData(form));
    delete v.file;
    if (gallery && !file) return setMsg('Choose a file first.');
    run(async () => {
      const path = file && await upload(file);
      if (path) Object.assign(v, gallery ? {path, type: file!.type === 'video/mp4' ? 'video' : 'image'} : {photoPath: path});
      ok(await (edit ? models()[kind].update({id: edit.id, ...v}) : models()[kind].create(v)));
      if (path && edit?.photoPath) await remove({path: edit.photoPath});
      form.reset(); setFile(undefined); setEdit(undefined);
    });
  }
  const del = (i: any) => confirm('Delete this item?') && run(async () => {
    ok(await models()[kind].delete({id: i.id}));
    const path = i.path || i.photoPath;
    if (path) await remove({path});
  });
  return <section className="space-y-3">
    <h2 className="text-xl font-bold">{gallery ? 'Classroom photos and videos' : 'Achievements and toppers'}</h2>
    <form key={edit?.id ?? 'new'} onSubmit={save} className="card space-y-3">
      {(gallery ? [['caption','Caption']] : [['name','Student name'],['className','Class'],['score','Score'],['title','Title']]).map(([n,l]) =>
        <input key={n} className="field" name={n} aria-label={l} placeholder={l} maxLength={120} required={n==='name'} defaultValue={edit?.[n] ?? ''}/>)}
      <label className="block rounded-xl border-2 border-dashed p-5" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
        Drop a file here or choose one<input type="file" name="file" accept={Object.keys(EXT).join()} onChange={e => pick(e.target.files?.[0])}/></label>
      {url && (file!.type === 'video/mp4' ? <video src={url} controls className="max-h-48"/> : <img src={url} alt="Preview" className="max-h-48"/>)}
      {msg && <p role="alert" className="text-red-700">{msg}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : edit ? 'Save changes' : 'Publish'}</button>
    </form>
    <p>{status}</p>
    {items.map(i => <div key={i.id} className="card flex items-center gap-3">
      {gallery && <div className="w-32"><Media m={i}/></div>}
      <span className="flex-1">{gallery ? i.caption : `${i.name}, ${i.className} ${i.score}`}</span>
      {!gallery && <button onClick={() => { setEdit(i); setFile(undefined); }}>Edit</button>}
      <button className="text-red-700" disabled={busy} onClick={() => del(i)}>Delete</button>
    </div>)}
  </section>;
}

export default function Owner() {
  const [state, setState] = useState<'wait' | 'out' | 'in'>('wait');
  async function verify() {
    if (!ready) return setState('out');
    try {
      const {tokens} = await fetchAuthSession();
      const groups = (tokens?.accessToken.payload['cognito:groups'] ?? []) as string[];
      if (groups.includes('ADMINS')) return setState('in');
      if (tokens) await signOut();
    } catch { /* treat as signed out */ }
    setState('out');
  }
  useEffect(() => { verify(); }, []);
  if (state === 'wait') return <p className="p-6">Checking sign-in…</p>;
  if (state === 'out') return <SignIn done={verify}/>;
  return <main className="mx-auto max-w-3xl space-y-8 p-5">
    <div className="flex justify-between"><h1 className="text-2xl font-bold text-navy">Owner Portal</h1><button className="btn" onClick={async () => { await signOut(); setState('out'); }}>Sign out</button></div>
    <Manager kind="MediaGallery"/><Manager kind="Achievements"/>
  </main>;
}
