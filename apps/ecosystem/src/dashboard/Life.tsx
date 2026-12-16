import { useEffect, useState, type ReactNode } from 'react';
import { openLocalDatabase } from '@ecosystem/storage';
import { databaseConfig } from '../modules/groei/storage';
import { validateSettings, type GrowthSettings, type LifePreferences } from '../modules/groei/domain';
import { compareDays,daily,defaults,reviewPeriod,reviews,routines,steps,timeline } from './life';
import { localDateKey } from './summary';
import type { DashboardData } from './data';

async function preferences(day:string, change?:Partial<LifePreferences>) {
  const db=await openLocalDatabase(databaseConfig);
  try {
    const row=await db.get<GrowthSettings>('settings','ugs');
    if(row) validateSettings(row);
    const saved=row?.life??defaults(day);
    const life={...saved,...(saved.day===day?{}:{day,ignored:[],selection:''}),...change};
    if(change) {
      const updated:GrowthSettings={id:'ugs',meaning35:row?.meaning35??'',life,updatedAt:new Date().toISOString()};
      validateSettings(updated);
      await db.put('settings',updated);
    }
    return life;
  } finally { db.close(); }
}

export function Life({data,now,compact,reminders}:{data:DashboardData;now:Date;compact:boolean;reminders:ReactNode}) {
  const day=localDateKey(now);
  const [p,set]=useState<LifePreferences>();
  const [error,warn]=useState('');
  const [saving,busy]=useState(false);
  const [chosen,select]=useState<number>();
  const [range,period]=useState(7);
  const [filter,source]=useState('');
  useEffect(()=>{
    let active=true;
    preferences(day).then(v=>{if(active)set(v);},()=>{if(active)warn('Instellingen laden mislukt.');});
    return ()=>{active=false;};
  },[day]);
  async function save(change:Partial<LifePreferences>) {
    if(saving)return;
    busy(true);
    try { set(await preferences(day,change)); warn(''); }
    catch {warn('Niet opgeslagen. Controleer de beschikbare opslagruimte.');}
    finally {busy(false);}
  }
  if(!p||p.day!==day)return <p role="status">{error||'Dagoverzicht laden…'}</p>;
  const d=daily(data,now,p);
  const index=chosen??d.review;
  const key=reviewPeriod(day,index)+':'+index;
  const checked=p.steps[key]??[];
  const enabled=routines[index]!.filter(i=>!p.disabled.includes(index+'-'+i));
  const plan=data.dayPlan;
  const focus=d.focus;
  const events=p.insights?timeline(data,day):[];
  const filtered=events.filter(e=>!filter||e.source===filter);
  const stats=compareDays(filtered,day,range);
  const today = d.choices.filter(candidate => candidate !== focus && candidate.score > 1 && !candidate.href.startsWith('/sport/planning#plan-'));
  const limited=compact||p.mode==='Druk'||p.mode==='Rust';
  return <div className="pe-life">
    {error&&<p role="alert">{error}</p>}
    <section className="pe-lead">
      <small>{d.morning?'Dagstart':d.evening?'Avond':'Vandaag'} · {p.mode}</small>
      {p.suggestions&&focus ? <>
        <h2>{focus.title}</h2><p>{focus.reason} · {focus.source}</p>
        <a className="button button-primary" href={focus.href}>Open {focus.source} →</a>
        <details><summary>Waarom deze keuze?</summary>
          <p>Je eigen keuze gaat voor. Daarna tellen deadlines, dagritme en open registraties. Rust verlaagt de prioriteit van sport.</p>
          <label>Andere focus <select value={p.selection} disabled={saving} onChange={e=>void save({selection:e.target.value})}>
            <option value="">Automatisch</option>{d.choices.map(c=><option key={c.href} value={c.href}>{c.title}</option>)}
          </select></label>
          <button disabled={saving} onClick={()=>void save({ignored:[...p.ignored,focus.href],selection:''})}>Vandaag overslaan</button>
        </details>
      </>:<><h2>Jouw dag</h2><a href="/groei/acties">Naar mijn acties</a></>}
      <details><summary>Dagritme en privacy</summary>
        <fieldset disabled={saving}>
          <label>Modus <select value={p.mode} onChange={e=>void save({mode:e.target.value as LifePreferences['mode']})}>{['Normaal','Rust','Druk','Review'].map(m=><option key={m}>{m}</option>)}</select></label>
          {([['morningEnd','Einde ochtend',1,15],['evening','Avond vanaf',16,23],['reviewDay','Weekreview',0,6]] as const).map(([field,label,a,b])=><label key={field}>{label} <select value={p[field]} onChange={e=>void save({[field]:Number(e.target.value)})}>{Array.from({length:b-a+1},(_,i)=><option key={i} value={a+i}>{field==='reviewDay'?['Zo','Ma','Di','Wo','Do','Vr','Za'][i]:(a+i)+' uur'}</option>)}</select></label>)}
          <label>Tijd voor training <select value={p.minutes} onChange={e=>void save({minutes:Number(e.target.value)})}>{[0,15,30,45,60,90,120,180].map(m=><option key={m} value={m}>{m?m+' min':'Geen limiet'}</option>)}</select></label>
          <label><input type="checkbox" checked={p.suggestions} onChange={()=>void save({suggestions:!p.suggestions})}/> Advies tonen</label>
          <label><input type="checkbox" checked={p.insights} onChange={()=>void save({insights:!p.insights})}/> Registratiedagen van Groei, Kennis, sport en dagboek samen bekijken</label>
          <button onClick={()=>void save({...defaults(day),steps:p.steps})}>Voorkeuren herstellen</button>
        </fieldset>
      </details>
    </section>
    {!compact&&<section><h2>Vandaag</h2>
      {today.slice(0,limited?1:4).map(c=><a className="pe-row" key={c.href} href={c.href}>{c.source} · {c.reason}</a>)}
      {d.pendingSessions.slice(0, limited ? 1 : 4).map(session => (
        <a className="pe-row" key={session.id} href={'/sport/planning#plan-'+encodeURIComponent(session.id)}>{session.title} · {session.minutes} min gepland</a>
      ))}
      {!today.length && !d.pendingSessions.length && <p>Geen andere dagacties gevonden.</p>}
      <div className="chip-row">
        <a className="chip" href="/groei/acties">Bekijk acties</a>
        <a className="chip" href="/groei/gewoontes">Gewoontes</a>
        <a className="chip" href="/voeding/planning">Maaltijdplanning</a>
      </div>
      {(plan?.plans.some(session => session.date > day) ?? false) && (
        <details><summary>Geplande trainingen komende week</summary>
          {plan?.plans.filter(session => session.date > day)
            .sort((a, b) => a.date.localeCompare(b.date))
            .map(session => <a className="pe-row" key={session.id} href={'/sport/planning#plan-'+encodeURIComponent(session.id)}>
              {session.date.slice(8)}-{session.date.slice(5, 7)} · {session.title} · {session.minutes} min
            </a>)}
        </details>
      )}
      <details open={p.mode==='Review'||undefined}><summary>{reviews[index]} · {enabled.filter(i=>checked.includes(String(i))).length}/{enabled.length}</summary>
        <select aria-label="Routine" value={index} onChange={e=>select(Number(e.target.value))}>{reviews.map((v,i)=><option key={v} value={i}>{v}</option>)}</select>
        <p>Vanaf {key.slice(0,10)} · vink aan wat je hebt bekeken.</p>
        {enabled.map(i=>{
          const [name,url]=steps[i]!;
          const done=checked.includes(String(i));
          return <div key={i}><input type="checkbox" aria-label={name+' bekeken'} checked={done} disabled={saving} onChange={()=>{
            const history={...p.steps,[key]:done?checked.filter(s=>s!==String(i)):[...checked,String(i)]};
            void save({steps:Object.fromEntries(Object.entries(history).sort(([a],[b])=>b.localeCompare(a)).slice(0,400))});
          }}/><a href={url}>{name}</a></div>;
        })}
        <details><summary>Stappen en historie</summary>
          {routines[index]!.map(i=>{
            const id=index+'-'+i;
            return <label key={i}><input type="checkbox" disabled={saving} checked={!p.disabled.includes(id)} onChange={()=>void save({disabled:p.disabled.includes(id)?p.disabled.filter(s=>s!==id):[...p.disabled,id]})}/>{steps[i]![0]}</label>;
          })}
          {Object.keys(p.steps).sort().reverse().filter(k=>k.endsWith(':'+index)).slice(0,12).map(k=><p key={k}>{k.slice(0,10)} · {p.steps[k]!.length} bekeken</p>)}
          <button disabled={saving} onClick={()=>{if(window.confirm('Alle routinehistorie verwijderen?'))void save({steps:{}});}}>Historie verwijderen</button>
        </details>
      </details>
    </section>}
    {!limited&&<>
      <section><h2>Jouw keuze</h2>
        {plan?.inbox.map(item => <a className="pe-row" key={item.id} href={'/groei/acties?filter=inbox&bewerk='+encodeURIComponent(item.id)}>Inbox · {item.title}</a>)}
        {!!data.financien?.budgetsOver&&<a className="pe-row" href="/financien">Budgetten controleren</a>}
        {!!plan?.upcoming&&<a className="pe-row" href="/groei/doelen">{plan.upcoming} actieve doelen met streefdatum tot en met volgende week</a>}
        {!plan?.inbox.length&&!data.financien?.budgetsOver&&!plan?.upcoming&&<p>Geen open keuzes gevonden.</p>}
      </section>
      <section><h2>Voortgang</h2>
        <a className="pe-row" href="/groei/gewoontes">{data.checks.filter(c=>c.date===day).length} keer afgevinkt vandaag</a>
        <a className="pe-row" href="/kennis">{data.kennis?.minutesThisWeek||'Geen'} minuten leren geregistreerd deze week</a>
        <a className="pe-row" href="/quest">Challenges en beloningen →</a>
      </section>
      <section><h2>Aandacht</h2>
        {reminders}
        {!!plan?.stale&&<a className="pe-row" href="/groei/doelen">{plan.stale} actieve doelen minstens 14 dagen zonder wijziging of afgeronde actie</a>}
        {!!p.minutes&&d.minutes>p.minutes&&<a className="pe-row" href="/sport/planning">Trainingen vragen {d.minutes-p.minutes} min meer dan beschikbaar</a>}
        {!plan?.stale&&(!p.minutes||d.minutes<=p.minutes)&&<p>Geen extra signalen uit doelen of trainingstijd.</p>}
      </section>
      <section><h2>Inzichten</h2>
        {!p.insights?<p>Je kunt de tijdlijn aanzetten bij Dagritme en privacy.</p>:<>
          <select aria-label="Periode" value={range} onChange={e=>period(Number(e.target.value))}>{[1,7,30,90,365].map(n=><option key={n} value={n}>{n} d</option>)}</select>
          <select aria-label="Bron" value={filter} onChange={e=>source(e.target.value)}><option value="">Alle bronnen</option>{Array.from(new Set(events.map(e=>e.source))).map(s=><option key={s}>{s}</option>)}</select>
          <p>Unieke dagen met registraties vanaf {stats.from} · {stats.current||'geen gegevens'}. Voorgaande {range} d · {stats.before||'geen gegevens'}.</p>
          <details><summary>Tijdlijn · laatste 20 registraties</summary>{filtered.filter(e=>e.date>=stats.from).slice(0,20).map((e,i)=><a className="pe-row" key={i} href={e.href}>{e.date} · {e.source}</a>)}</details>
        </>}
      </section>
    </>}
  </div>;
}
