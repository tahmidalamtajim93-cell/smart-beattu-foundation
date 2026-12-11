import React, { useState } from 'react';
import { FiMenu, FiX, FiPhone, FiMail, FiMapPin, FiCalendar, FiArrowRight, FiUsers, FiHeart, FiShield } from 'react-icons/fi';
import { configured, db, storage } from './api';
import { Badge, Empty, ErrorBox, Logo, Spinner, day, today, useLoad } from './ui';

const LINKS = [['', 'Home'], ['about', 'About Foundation'], ['projects', 'Our Projects'], ['activities', 'Our Activities'], ['events', 'Events'], ['notices', 'Notices'], ['contact', 'Contact']];

function Section({ title, load, children, empty, more }) {
  const { data, loading, error, reload } = useLoad(async () => (configured ? load() : []), []);
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-5 flex items-end justify-between gap-3"><h2 className="text-2xl font-bold tracking-tight">{title}</h2>{more && <a className="flex items-center gap-1 text-sm font-medium text-emerald-700" href={'#/' + more}>View all<FiArrowRight /></a>}</div>
      {error ? <ErrorBox error={error} retry={reload} /> : loading ? <Spinner /> : !data.length ? <div className="card"><Empty text={empty} /></div> : children(data)}
    </section>
  );
}
const projectCards = (rows) => (
  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{rows.map((p) => (
    <article key={p.id} className="card overflow-hidden">
      {p.image_path ? <img src={storage.publicUrl(p.image_path)} alt={p.name} className="h-44 w-full object-cover" /> : <div className="h-44 bg-gradient-to-br from-emerald-500 to-blue-600" />}
      <div className="space-y-2 p-4"><Badge value={p.status} /><h3 className="font-semibold">{p.name}</h3><p className="line-clamp-3 text-sm text-slate-500">{p.description}</p>
        <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-emerald-500" style={{ width: p.progress + '%' }} /></div><p className="text-xs text-slate-400">{p.progress}% complete</p></div>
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
    <article key={n.id} className={`card p-4 ${n.is_important ? 'border-l-4 border-l-emerald-500' : ''}`}>
      <p className="text-xs text-slate-400">{day(n.notice_date)}{n.is_important && <b className="ml-2 text-emerald-700">Important</b>}</p>
      <h3 className="font-semibold">{n.title}</h3><p className="whitespace-pre-wrap text-sm text-slate-600">{n.body}</p></article>
  ))}</div>
);
const projects = (q) => () => db.list('projects', { is_public: 'eq.true', order: 'created_at.desc', ...q });
const events = (q) => () => db.list('events', { is_public: 'eq.true', order: 'event_date.desc', ...q });
const notices = (q) => () => db.list('notices', { is_published: 'eq.true', order: 'is_important.desc,notice_date.desc', ...q });

function Info({ page }) {
  const { data, loading, error } = useLoad(async () => (configured ? (await db.list('settings', { id: 'eq.1' }))[0] || {} : {}), []);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (page === 'about') return (
    <section className="mx-auto max-w-3xl px-4 py-10"><h1 className="mb-4 text-3xl font-bold">About Foundation</h1>
      <p className="whitespace-pre-wrap text-slate-600">{data.about || 'Smart BeatTU Foundation works with its members, donors and volunteers on community projects.'}</p>
      {data.mission && <><h2 className="mb-2 mt-6 text-xl font-semibold">Our mission</h2><p className="whitespace-pre-wrap text-slate-600">{data.mission}</p></>}
    </section>
  );
  const items = [[FiPhone, data.phone, 'tel:'], [FiMail, data.email, 'mailto:'], [FiMapPin, data.address]].filter((x) => x[1]);
  return (
    <section className="mx-auto max-w-3xl px-4 py-10"><h1 className="mb-4 text-3xl font-bold">Contact</h1>
      <div className="card space-y-4 p-5">{items.length ? items.map(([I, v, pre]) => <p key={v} className="flex items-center gap-3"><I className="shrink-0 text-emerald-600" />{pre ? <a className="break-all underline" href={pre + v}>{v}</a> : v}</p>) : <Empty text="Contact details will be published soon." />}</div>
    </section>
  );
}

export function Public({ page }) {
  const [open, setOpen] = useState(false);
  const views = {
    about: <Info page="about" />, contact: <Info page="contact" />,
    projects: <Section title="Our Projects" load={projects()} empty="No projects have been published yet.">{projectCards}</Section>,
    activities: <><Section title="Completed projects" load={projects({ status: 'eq.completed' })} empty="No completed projects yet.">{projectCards}</Section><Section title="Past activities" load={events({ status: 'eq.completed' })} empty="No completed activities yet.">{eventCards}</Section></>,
    events: <Section title="Events" load={events()} empty="No events have been published yet.">{eventCards}</Section>,
    notices: <><Section title="Notices" load={notices({ is_archived: 'eq.false' })} empty="No current notices.">{noticeList}</Section><Section title="Notice archive" load={notices({ is_archived: 'eq.true' })} empty="The archive is empty.">{noticeList}</Section></>,
  };
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <a href="#/"><Logo /></a>
          <nav className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col border-b bg-white p-3 lg:static lg:flex lg:flex-row lg:items-center lg:gap-1 lg:border-0 lg:p-0`}>
            {LINKS.map(([k, t]) => <a key={k} href={'#/' + k} onClick={() => setOpen(false)} className={`rounded-lg px-3 py-2 text-sm font-medium ${page === k ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'}`}>{t}</a>)}
            <a href="#/login" onClick={() => setOpen(false)} className="btn justify-center lg:ml-2">Login</a>
          </nav>
          <button className="icon-btn lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <FiX /> : <FiMenu />}</button>
        </div>
      </header>
      <main className="flex-1" key={page}>
        {views[page] || <>
          <section className="bg-gradient-to-br from-emerald-700 via-teal-700 to-blue-800 px-4 py-16 text-white sm:py-24">
            <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-2"><div><h1 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">Smart BeatTU Foundation</h1>
              <p className="mt-4 max-w-xl text-emerald-50">Members, donors and volunteers working together for our community, with every contribution and expense recorded.</p>
              <div className="mt-7 flex flex-wrap gap-3"><a href="#/projects" className="rounded-lg bg-white px-5 py-2.5 font-semibold text-emerald-800">Our Projects</a><a href="#/contact" className="rounded-lg border border-white/60 px-5 py-2.5 font-semibold">Get in touch</a></div></div>
              <img src="logo.png" alt="Foundation logo, 2026" width="1536" height="1130" className="w-full rounded-2xl shadow-2xl" /></div>
          </section>
          <div className="mx-auto mt-8 grid max-w-6xl gap-4 px-4 md:grid-cols-3">
            {[[FiUsers, 'Membership', 'A registered community with a unique ID for every member.'], [FiHeart, 'Giving', 'Donations by cash, bKash, Nagad or bank, recorded by our team.'], [FiShield, 'Accountability', 'A ledger of income and spending kept by authorised staff.']].map(([I, t, d]) => <div key={t} className="card p-5"><I className="mb-2 text-2xl text-emerald-600" /><h3 className="font-semibold">{t}</h3><p className="text-sm text-slate-500">{d}</p></div>)}
          </div>
          <Section title="Latest notices" load={notices({ is_archived: 'eq.false', limit: 3 })} empty="No notices yet." more="notices">{noticeList}</Section>
          <Section title="Upcoming events" load={events({ status: 'eq.upcoming', event_date: 'gte.' + today(), order: 'event_date.asc', limit: 4 })} empty="No upcoming events yet." more="events">{eventCards}</Section>
          <Section title="Recent projects" load={projects({ limit: 3 })} empty="No projects yet." more="projects">{projectCards}</Section>
        </>}
      </main>
      <footer className="bg-slate-900 px-4 py-8 text-center text-sm text-slate-400"><div className="mb-2 flex justify-center"><Logo light /></div>© {new Date().getFullYear()} Smart BeatTU Foundation</footer>
    </div>
  );
}
