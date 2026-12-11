import React, { useEffect, useState } from 'react';
import { FiMenu, FiX, FiPhone, FiMail, FiMapPin, FiCalendar, FiArrowRight, FiChevronDown, FiChevronLeft, FiChevronRight, FiLogIn, FiLink, FiFacebook, FiPlayCircle } from 'react-icons/fi';
import { configured, db, storage } from './api';
import { Badge, Empty, ErrorBox, Logo, Spinner, day, today, useLoad } from './ui';

const MENU = [
  ['', 'মূলপাতা'],
  ['about', 'পরিচিতি', [['about', 'প্রতিষ্ঠান সম্পর্কে'], ['committee', 'পরিচালনা কমিটি']]],
  ['projects', 'কার্যক্রম', [['projects', 'আমাদের প্রকল্প'], ['activities', 'সম্পন্ন কার্যক্রম'], ['events', 'ইভেন্ট']]],
  ['notices', 'নোটিশ'],
  ['gallery', 'গ্যালারি'],
  ['contact', 'যোগাযোগ'],
];

const projects = (q) => () => db.list('projects', { is_public: 'eq.true', order: 'created_at.desc', ...q });
const events = (q) => () => db.list('events', { is_public: 'eq.true', order: 'event_date.desc', ...q });
const notices = (q) => () => db.list('notices', { is_published: 'eq.true', order: 'is_important.desc,notice_date.desc', ...q });
const gallery = (q) => () => db.list('gallery', { order: 'created_at.desc', ...q });
const leaders = () => db.list('leaders', { order: 'sort_order.asc,created_at.asc' });
const links = () => db.list('links', { order: 'sort_order.asc,created_at.asc' });
const settings = async () => (await db.list('settings', { id: 'eq.1' }))[0] || {};
const useData = (fn, empty = []) => useLoad(async () => (configured ? fn() : empty), []);

const More = ({ to, children = 'আরো দেখুন' }) => (
  <div className="mt-5 text-center"><a href={'#/' + to} className="inline-flex items-center gap-2 rounded-md bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">{children}<FiArrowRight /></a></div>
);
const Heading = ({ children }) => (
  <div className="mb-5 flex items-center gap-4"><h2 className="text-2xl font-bold">{children}</h2><span className="h-px flex-1 bg-slate-200" /></div>
);
const Avatar = ({ path, name, className }) => (path
  ? <img src={storage.publicUrl(path)} alt={name} className={`object-cover ${className}`} />
  : <svg viewBox="0 0 40 40" className={`bg-emerald-50 text-emerald-200 ${className}`} aria-hidden="true"><circle cx="20" cy="15" r="7" fill="currentColor" /><path d="M6 40c0-11 6-15 14-15s14 4 14 15z" fill="currentColor" /></svg>);

function Section({ title, load, children, empty }) {
  const { data, loading, error, reload } = useData(load);
  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <Heading>{title}</Heading>
      {error ? <ErrorBox error={error} retry={reload} /> : loading ? <Spinner /> : !data.length ? <div className="card"><Empty text={empty} /></div> : children(data)}
    </section>
  );
}

const projectCards = (rows) => (
  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{rows.map((p) => (
    <article key={p.id} className="card overflow-hidden">
      {p.image_path ? <img src={storage.publicUrl(p.image_path)} alt={p.name} className="h-44 w-full object-cover" /> : <div className="h-44 bg-gradient-to-br from-emerald-500 to-blue-600" />}
      <div className="space-y-2 p-4"><Badge value={p.status} /><h3 className="font-semibold">{p.name}</h3><p className="line-clamp-3 text-sm text-slate-500">{p.description}</p>
        <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-emerald-500" style={{ width: p.progress + '%' }} /></div><p className="text-xs text-slate-400">{p.progress}% সম্পন্ন</p></div>
    </article>
  ))}</div>
);
const eventCards = (rows) => (
  <div className="grid gap-4 md:grid-cols-2">{rows.map((e) => (
    <article key={e.id} className="card flex gap-4 p-4"><FiCalendar className="mt-1 shrink-0 text-2xl text-blue-600" />
      <div className="min-w-0 space-y-1"><h3 className="font-semibold">{e.title}</h3><p className="text-sm text-slate-500">{day(e.event_date)}{e.location && ' · ' + e.location}</p><p className="whitespace-pre-wrap text-sm">{e.description}</p><Badge value={e.status} /></div></article>
  ))}</div>
);
const noticeList = (rows) => (
  <div className="space-y-3">{rows.map((n) => (
    <article key={n.id} className={`card p-4 ${n.is_important ? 'border-l-4 border-l-red-500' : ''}`}>
      <p className="text-xs text-slate-400">{day(n.notice_date)}{n.is_important && <b className="ml-2 text-red-600">জরুরি</b>}</p>
      <h3 className="font-semibold">{n.title}</h3><p className="whitespace-pre-wrap text-sm text-slate-600">{n.body}</p></article>
  ))}</div>
);
const photoCard = (g) => {
  const Tag = g.video_url ? 'a' : 'figure';
  return (
    <Tag key={g.id} {...(g.video_url && { href: g.video_url, target: '_blank', rel: 'noreferrer' })} className="relative block overflow-hidden rounded-lg">
      <img src={storage.publicUrl(g.image_path)} alt={g.title} className="aspect-[4/3] w-full object-cover" />
      {g.video_url && <FiPlayCircle className="absolute inset-0 m-auto text-5xl text-white drop-shadow" />}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/85 to-transparent px-3 pb-3 pt-8 text-center text-sm font-semibold text-white">{g.title}</span>
    </Tag>
  );
};
const photoGrid = (rows) => <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map(photoCard)}</div>;
const leaderGrid = (rows) => (
  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{rows.map((p) => (
    <article key={p.id} className="card p-4 text-center">
      <Avatar path={p.photo_path} name={p.name} className="mx-auto size-24 rounded-full" />
      <h3 className="mt-3 font-bold">{p.name}</h3><p className="text-sm text-slate-500">({p.designation})</p>
      <div className="mt-2 flex justify-center gap-2 text-white">
        {[[FiPhone, p.phone && 'tel:' + p.phone, 'ফোন'], [FiMail, p.email && 'mailto:' + p.email, 'ইমেইল'], [FiFacebook, p.facebook_url, 'Facebook']].map(([I, href, t]) => href && <a key={t} href={href} aria-label={`${p.name} ${t}`} className="rounded bg-emerald-500 p-1.5"><I /></a>)}
      </div>
    </article>
  ))}</div>
);

function Slider() {
  const { data } = useData(gallery({ in_slider: 'eq.true', limit: 6 }));
  const slides = data?.length ? data.map((g) => [storage.publicUrl(g.image_path), g.title]) : [['slide1.svg', 'স্বাগতম Smart BeatTU Foundation-এর পক্ষ থেকে!'], ['slide2.svg', 'শিক্ষা • সুযোগ • সাফল্য']];
  const [i, setI] = useState(0);
  const at = i % slides.length;
  useEffect(() => { const t = setInterval(() => setI((x) => x + 1), 5000); return () => clearInterval(t); }, []);
  const step = (d) => setI((at + d + slides.length) % slides.length);
  return (
    <div className="relative h-64 overflow-hidden rounded-xl bg-emerald-900 sm:h-[26rem]" aria-roledescription="carousel">
      <img src={slides[at][0]} alt="" className="size-full object-cover" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/85 to-transparent px-4 pb-10 pt-20 text-center sm:pb-12"><p className="mx-auto max-w-xl text-xl font-bold leading-snug text-white sm:text-3xl">{slides[at][1]}</p></div>
      <div className="absolute bottom-4 left-4 flex gap-1.5">{slides.map((_, n) => <button key={n} aria-label={`স্লাইড ${n + 1}`} onClick={() => setI(n)} className={`size-2.5 rounded-full ${n === at ? 'bg-green-400' : 'bg-white/40'}`} />)}</div>
      <div className="absolute bottom-3 right-3 flex gap-2">
        <button className="rounded-md bg-emerald-600/70 p-2 text-white" aria-label="আগের স্লাইড" onClick={() => step(-1)}><FiChevronLeft /></button>
        <button className="rounded-md bg-green-500 p-2 text-white" aria-label="পরের স্লাইড" onClick={() => step(1)}><FiChevronRight /></button>
      </div>
    </div>
  );
}

function NoticeBoard() {
  const { data, error } = useData(notices({ is_archived: 'eq.false', limit: 5 }));
  return (
    <aside className="rounded-xl bg-slate-100 p-4">
      <h2 className="mb-3 text-center text-xl font-bold">📢 নোটিশ বোর্ড</h2>
      {error && <ErrorBox error={error} />}
      <ul className="space-y-2.5">{(data || []).map((n) => (
        <li key={n.id} className="flex items-center gap-3 rounded-lg bg-white p-3 shadow-sm">
          <span className={`flex size-7 shrink-0 items-center justify-center rounded-full font-bold text-white ${n.is_important ? 'bg-red-500' : 'bg-emerald-500'}`}>!</span>
          <span className="line-clamp-2 flex-1 text-sm font-semibold">{n.title}</span>
          <a href="#/notices" className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">বিস্তারিত</a>
        </li>
      ))}</ul>
      {data && !data.length && <p className="py-4 text-center text-sm text-slate-500">এখনো কোনো নোটিশ নেই।</p>}
      <More to="notices">সকল নোটিশ</More>
    </aside>
  );
}

function LinkBox() {
  const { data } = useData(links);
  const defaults = [['শিক্ষা মন্ত্রণালয়', 'https://moedu.gov.bd'], ['শিক্ষা বোর্ড ফলাফল', 'http://www.educationboardresults.gov.bd'], ['বাংলাদেশ জাতীয় তথ্য বাতায়ন', 'https://bangladesh.gov.bd']];
  const rows = data?.length ? data.map((l) => [l.title, l.url]) : defaults;
  return (
    <aside className="rounded-xl bg-slate-100 p-4">
      <h2 className="mb-3 text-center text-xl font-bold">🔖 গুরুত্বপূর্ণ লিঙ্ক সমূহ</h2>
      <ul className="space-y-2">{rows.map(([t, url]) => (
        <li key={url} className="flex items-center gap-2 rounded-lg bg-white p-2.5 shadow-sm"><FiLink className="shrink-0 text-red-500" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{t}</span>
          <a href={url} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">ভিজিট করুন</a></li>
      ))}</ul>
    </aside>
  );
}

const ABOUT = 'সদস্য, দাতা ও স্বেচ্ছাসেবকদের সম্মিলিত উদ্যোগে শিক্ষা ও সমাজের কল্যাণে কাজ করছে আমাদের ফাউন্ডেশন। প্রতিটি অনুদান ও খরচের হিসাব যত্নের সাথে সংরক্ষণ করা হয়।';

function Home() {
  const info = useData(settings, {}).data || {};
  const people = useData(leaders).data || [];
  const photos = useData(gallery({ limit: 3 })).data || [];
  const stats = useData(() => db.rpc('public_stats'), {}).data;
  const messages = people.filter((p) => p.message).slice(0, 2);
  const blank = (n) => Array.from({ length: n }, (_, i) => ({ id: i, name: 'নাম শীঘ্রই আসছে', designation: 'পদবি' }));
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-2"><Slider /></div>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-3">
        <div className="min-w-0 space-y-8 lg:col-span-2">
          <section className="relative md:min-h-96">
            <div className="flex h-56 items-center justify-center rounded-lg bg-gradient-to-b from-emerald-100 to-slate-800 p-6 md:absolute md:inset-y-0 md:left-0 md:h-auto md:w-1/2 md:items-start"><img src="logo.png" alt="ফাউন্ডেশনের লোগো" className="max-h-full w-full max-w-xs rounded-lg bg-white object-contain p-2" /></div>
            <div className="relative bg-white p-5 shadow-lg md:ml-auto md:w-3/5 md:translate-y-12 md:rounded-lg">
              <h2 className="inline-block border-b-4 border-green-500 pb-1 text-2xl font-bold">প্রতিষ্ঠান সম্পর্কে</h2>
              <p className="mt-3 line-clamp-[9] whitespace-pre-wrap text-sm leading-7 text-slate-600">{info.about || ABOUT}</p>
              <a href="#/about" className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white">বিস্তারিত পড়ুন</a>
            </div>
          </section>
          <section className="md:pt-12">
            <Heading>পরিচালকদের বাণী</Heading>
            <div className="grid gap-4 sm:grid-cols-2">{(messages.length ? messages : blank(2)).map((p) => (
              <article key={p.id} className="card p-4">
                <div className="flex items-start justify-between"><Avatar path={p.photo_path} name={p.name} className="size-24 rounded-lg" /><span className="text-6xl leading-none text-emerald-600" aria-hidden="true">”</span></div>
                <p className="mt-3 line-clamp-4 text-sm text-slate-600">{p.message || 'পরিচালকের বাণী শীঘ্রই এখানে প্রকাশ করা হবে।'}</p>
                <h3 className="mt-3 font-bold">{p.name}</h3><p className="text-sm text-slate-500">{p.designation}</p>
              </article>
            ))}</div>
          </section>
        </div>
        <div className="space-y-6"><NoticeBoard /><LinkBox /></div>
      </div>
      <section className="bg-white py-8"><div className="mx-auto max-w-6xl px-4"><Heading>ছবি এবং ভিডিও গ্যালারি</Heading>
        {photos.length ? photoGrid(photos) : <div className="grid gap-4 sm:grid-cols-3">{['অনুষ্ঠানের ছবি', 'বৃত্তি প্রদান', 'আমাদের কার্যক্রম'].map((t) => <div key={t} className="flex aspect-[4/3] items-end justify-center rounded-lg bg-gradient-to-b from-emerald-200 to-slate-800 p-3 text-sm font-semibold text-white">{t} — শীঘ্রই</div>)}</div>}
        <More to="gallery" />
      </div></section>
      <section className="mx-auto max-w-6xl px-4 py-8"><Heading>পরিচালনা কমিটি</Heading>{leaderGrid(people.length ? people.slice(0, 4) : blank(4))}<More to="committee" /></section>
      {stats && stats.members !== undefined && (
        <section className="bg-white py-8"><div className="mx-auto grid max-w-4xl grid-cols-2 justify-items-center gap-4 px-4 sm:grid-cols-4">
          {[['members', 'সক্রিয় সদস্য'], ['volunteers', 'স্বেচ্ছাসেবক'], ['projects', 'প্রকল্প'], ['events', 'ইভেন্ট']].map(([k, t]) => (
            <div key={k} className="flex size-32 flex-col items-center justify-center rounded-full border border-slate-200 shadow-sm"><b className="text-3xl text-emerald-700">{Number(stats[k]).toLocaleString('bn-BD')}</b><span className="text-sm font-semibold">{t}</span></div>
          ))}
        </div></section>
      )}
      <Section title="আসন্ন ইভেন্ট" load={events({ status: 'eq.upcoming', event_date: 'gte.' + today(), order: 'event_date.asc', limit: 4 })} empty="এখনো কোনো আসন্ন ইভেন্ট নেই।">{eventCards}</Section>
      <Section title="সাম্প্রতিক প্রকল্প" load={projects({ limit: 3 })} empty="এখনো কোনো প্রকল্প প্রকাশ করা হয়নি।">{projectCards}</Section>
    </>
  );
}

function Info({ page }) {
  const { data, loading, error } = useData(settings, {});
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (page === 'about') return (
    <section className="mx-auto max-w-3xl px-4 py-8"><Heading>প্রতিষ্ঠান সম্পর্কে</Heading>
      <p className="whitespace-pre-wrap leading-7 text-slate-600">{data.about || ABOUT}</p>
      {data.mission && <><h2 className="mb-2 mt-6 text-xl font-semibold">আমাদের লক্ষ্য</h2><p className="whitespace-pre-wrap text-slate-600">{data.mission}</p></>}
    </section>
  );
  const items = [[FiPhone, data.phone, 'tel:'], [FiMail, data.email, 'mailto:'], [FiMapPin, data.address]].filter((x) => x[1]);
  return (
    <section className="mx-auto max-w-3xl px-4 py-8"><Heading>যোগাযোগ</Heading>
      <div className="card space-y-4 p-5">{items.length ? items.map(([I, v, pre]) => <p key={v} className="flex items-center gap-3"><I className="shrink-0 text-emerald-600" />{pre ? <a className="break-all underline" href={pre + v}>{v}</a> : v}</p>) : <Empty text="যোগাযোগের তথ্য শীঘ্রই প্রকাশ করা হবে।" />}</div>
    </section>
  );
}

function TopBar() {
  const note = useData(notices({ is_archived: 'eq.false', limit: 1 })).data?.[0];
  const info = useData(settings, {}).data || {};
  return (
    <div className="bg-white text-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
        <span className="rounded-md bg-emerald-600 px-3 py-0.5 font-semibold text-white">আপডেট</span>
        <a href="#/notices" className="min-w-0 flex-1 truncate">{note ? note.title : 'আমাদের ওয়েবসাইটে আপনাকে স্বাগতম।'}</a>
        <span className="hidden gap-4 text-slate-500 md:flex">{info.reg_no && <span>রেজি. নং: <b className="text-slate-800">{info.reg_no}</b></span>}{info.phone && <span>ফোন: <b className="text-slate-800">{info.phone}</b></span>}<span>স্থাপিত: <b className="text-slate-800">২০২৬</b></span></span>
      </div>
    </div>
  );
}

export function Public({ page }) {
  const [open, setOpen] = useState(false);
  const views = {
    about: <Info page="about" />, contact: <Info page="contact" />,
    committee: <Section title="পরিচালনা কমিটি" load={leaders} empty="কমিটির তথ্য শীঘ্রই প্রকাশ করা হবে।">{leaderGrid}</Section>,
    gallery: <Section title="ছবি এবং ভিডিও গ্যালারি" load={gallery()} empty="এখনো কোনো ছবি যোগ করা হয়নি।">{photoGrid}</Section>,
    projects: <Section title="আমাদের প্রকল্প" load={projects()} empty="এখনো কোনো প্রকল্প প্রকাশ করা হয়নি।">{projectCards}</Section>,
    activities: <><Section title="সম্পন্ন প্রকল্প" load={projects({ status: 'eq.completed' })} empty="এখনো কোনো সম্পন্ন প্রকল্প নেই।">{projectCards}</Section><Section title="পূর্ববর্তী কার্যক্রম" load={events({ status: 'eq.completed' })} empty="এখনো কোনো সম্পন্ন কার্যক্রম নেই।">{eventCards}</Section></>,
    events: <Section title="ইভেন্ট" load={events()} empty="এখনো কোনো ইভেন্ট নেই।">{eventCards}</Section>,
    notices: <><Section title="নোটিশ" load={notices({ is_archived: 'eq.false' })} empty="কোনো চলতি নোটিশ নেই।">{noticeList}</Section><Section title="পুরনো নোটিশ" load={notices({ is_archived: 'eq.true' })} empty="আর্কাইভ খালি।">{noticeList}</Section></>,
  };
  const item = 'rounded-full px-3.5 py-1.5 font-semibold';
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <TopBar />
      <header className="sticky top-0 z-20 px-4 py-2">
        <div className="mx-auto flex max-w-6xl items-center justify-between rounded-xl bg-white px-4 py-3 shadow-lg">
          <a href="#/"><Logo /></a>
          <nav className={`${open ? 'flex' : 'hidden'} absolute inset-x-4 top-full flex-col gap-1 rounded-xl bg-white p-3 shadow-lg lg:static lg:flex lg:flex-row lg:items-center lg:p-0 lg:shadow-none`}>
            {MENU.map(([k, t, sub]) => (
              <div key={t} className="group relative">
                <a href={'#/' + k} onClick={() => setOpen(false)} className={`${item} flex items-center gap-1 ${page === k || sub?.some(([s]) => s === page) ? 'bg-emerald-600 text-white' : 'hover:bg-slate-100'}`}>{t}{sub && <FiChevronDown />}</a>
                {sub && <div className="pl-4 lg:absolute lg:left-0 lg:top-full lg:hidden lg:w-52 lg:rounded-lg lg:bg-white lg:p-2 lg:shadow-xl lg:group-focus-within:block lg:group-hover:block">
                  {sub.map(([s, label]) => <a key={s} href={'#/' + s} onClick={(e) => { setOpen(false); e.currentTarget.blur(); }} className="block rounded-md px-3 py-1.5 text-sm hover:bg-emerald-50">{label}</a>)}
                </div>}
              </div>
            ))}
            <a href="#/login" onClick={() => setOpen(false)} className="btn justify-center bg-green-500 lg:ml-2"><FiLogIn />Login</a>
          </nav>
          <button className="icon-btn lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <FiX /> : <FiMenu />}</button>
        </div>
      </header>
      <main className="flex-1" key={page}>{views[page] || <Home />}</main>
      <footer className="bg-emerald-900 px-4 py-8 text-center text-sm text-emerald-100"><div className="mb-2 flex justify-center"><Logo light /></div>© {new Date().getFullYear()} Smart BeatTU Foundation</footer>
    </div>
  );
}
