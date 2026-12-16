import { useEffect, useRef, useState } from 'react';
import { newId } from '@ecosystem/core';
import { openLocalDatabase } from '@ecosystem/storage';
import { databaseConfig } from './modules/groei/storage';
import { INBOX_CATEGORIES, suggestInboxCategory, validateAction, type Action, type InboxCategory } from './modules/groei/domain';
import { installableApps } from './installableApps';

const destinations = [
  ['Doel toevoegen', '/groei/doelen?nieuw=1'],
  ['Boek of cursus toevoegen', '/kennis/bibliotheek?nieuw=1'],
  ['Leerpunt toevoegen', '/kennis/inzichten?nieuw=1'],
  ['Inkomen registreren', '/financien/transacties?nieuw=1&soort=inkomen'],
  ['Recept toevoegen', '/voeding/recepten/nieuw'],
  ['Maaltijd registreren', '/voeding/toevoegen'],
  ['Training plannen', '/sport/planning'],
  ['Krachttraining registreren', '/kracht/training'],
  ['Duurtraining registreren', '/duur/toevoegen'],
  ['Quest bekijken of toevoegen', '/quest/quests'],
  ['Lichaamscheck-in', '/lichaam/invoeren'],
  ['Reflectie schrijven', '/lichaam/dagboek/schrijven']
] as const;
export function Capture(){
  const ref=useRef<HTMLDialogElement>(null);
  const [value,set]=useState('');
  const [query,search]=useState('');
  const [inbox,queue]=useState(true);
  const [result,show]=useState('');
  const [category, setCategory] = useState<InboxCategory | ''>('');
  const suggested = suggestInboxCategory(value);
  const [error,warn]=useState('');
  const [saving,busy]=useState(false);
  const inFlight = useRef(false);
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();
        if (!ref.current?.open) ref.current?.showModal();
      }
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[]);
  async function submit(){
    if(!value.trim()||inFlight.current)return;
    inFlight.current = true;
    warn('');busy(true);
    try {
      const now=new Date().toISOString();
      const action:Action={id:newId(),title:value.trim(),inbox,...(inbox && category ? { inboxCategory: category } : {}),notes:'',status:'open',goalId:null,skillId:null,dueDate:null,doneAt:null,createdAt:now,updatedAt:now};
      validateAction(action);
      const db=await openLocalDatabase(databaseConfig);
      try { await db.put('actions',action); } finally { db.close(); }
      set('');setCategory('');show(action.id);
      window.dispatchEvent(new Event('pe-captured'));
    } catch { warn('Opslaan mislukt. Je invoer staat nog in dit venster.'); }
    finally { inFlight.current = false; busy(false); }
  }
  return <div className="pe-capture">
    <button type="button" onClick={()=>ref.current?.showModal()}>＋ Vastleggen</button>
    <dialog aria-label="Snel vastleggen" ref={ref}>
      <button type="button" onClick={()=>ref.current?.close()}>Sluiten</button>
      <h2>Snel vastleggen</h2>
      <form onSubmit={e=>{e.preventDefault();void submit();}}>
        <input aria-label="Idee of actie" placeholder="Idee of actie" maxLength={200} value={value} disabled={saving} onChange={e=>{set(e.target.value);show('');}}/>
        <label><input type="checkbox" checked={inbox} onChange={()=>queue(!inbox)}/> Later uitwerken in Groei</label>
        {inbox && <label>Type inbox-item <select aria-label="Type inbox-item" value={category} disabled={saving} onChange={event => {
          setCategory(INBOX_CATEGORIES.find(item => item === event.target.value) ?? '');
        }}>
          <option value="">Zonder categorie</option>
          {INBOX_CATEGORIES.map(item => <option key={item} value={item}>{item}</option>)}
        </select></label>}
        {inbox && !category && suggested && <button type="button" onClick={() => setCategory(suggested)}>
          Suggestie gebruiken · {suggested}
        </button>}
        <button disabled={!value.trim()||saving}>Als actie bewaren</button>
      </form>
      {result&&<p role="status">Lokaal bewaard · <a onClick={()=>ref.current?.close()} href={'/groei/acties?bewerk='+encodeURIComponent(result)}>Actie openen</a></p>}
      {error&&<p role="alert">{error}</p>}
      <input type="search" aria-label="Zoek onderdelen" placeholder="Zoek app of invoerformulier" value={query} onChange={e=>search(e.target.value)}/>
      {[...destinations,...installableApps.map(a=>[a.name,a.startPath])].filter(([name])=>name?.toLowerCase().includes(query.toLowerCase())).map(([name,url])=><a className="pe-row" key={name} href={url} onClick={()=>ref.current?.close()}>{name}</a>)}
    </dialog>
  </div>;
}
