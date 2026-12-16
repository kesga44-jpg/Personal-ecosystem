import { completedPlanIds } from '@ecosystem/sportapp/planning';
import type { DashboardData } from './data';
import { localDateKey } from './summary';
import { shiftDate, weekStart, type LifePreferences } from '../modules/groei/domain';

export const reviews = ['Dagstart','Dagafsluiting','Weekreview','Maandreview','Kwartaalreview','Jaarreview'];
export const steps = [
  ['Focus bepalen','/groei/acties'],['Energie bekijken','/lichaam'],['Gewoontes','/groei/gewoontes'],
  ['Bewegen','/sport/planning'],['Reflectie','/lichaam/dagboek'],['Inbox verwerken','/groei/acties?filter=inbox'],
  ['Doelen en projecten','/groei/doelen'],['Leren','/kennis'],['Voeding','/voeding'],
  ['Financiën','/financien'],['Visie','/groei/visie'],['Prioriteiten vastleggen','/groei/evaluaties']
] as const;
export const routines = [[0,1,2,3],[5,2,4,0],[5,6,2,7,3,1,8,9,4,11],[6,2,7,3,9,4,11],[10,6,7,11],[10,6,4,11]];
export function defaults(day:string): LifePreferences {
  return {day,mode:'Normaal',morningEnd:12,evening:18,reviewDay:0,minutes:0,suggestions:true,insights:false,selection:'',ignored:[],steps:{},disabled:[]};
}
export function reviewPeriod(day:string,index:number) {
  const month=Number(day.slice(5,7));
  if(index<2) return day;
  if(index===2) return weekStart(day);
  const start=index===3?month:index===4?Math.floor((month-1)/3)*3+1:1;
  return day.slice(0,4)+'-'+String(start).padStart(2,'0')+'-01';
}
export function daily(data:DashboardData, now:Date, prefs:LifePreferences) {
  const day=localDateKey(now);
  const plan=data.dayPlan;
  const evening=now.getHours()>=prefs.evening;
  const morning=now.getHours()<prefs.morningEnd;
  const review=now.getDate()===1 ? (now.getMonth()===0?5:now.getMonth()%3===0?4:3) : now.getDay()===prefs.reviewDay?2:evening?1:0;
  const sessions = (plan?.plans ?? []).filter(session => session.date === day);
  const recorded = [
    ...data.activities.map(activity => ({
      date: localDateKey(new Date(activity.startedAt)),
      minutes: activity.durationMinutes,
      trainingId: activity.trainingId
    })),
    ...data.krachtDates.map(({ date }) => ({ date, minutes: 0 })),
    ...data.duurTotals.map(({ date, durationSec }) => ({ date, minutes: durationSec / 60 }))
  ];
  const done = completedPlanIds(sessions, recorded);
  const pendingSessions = sessions.filter(session => !done.has(session.id));
  const minutes = pendingSessions.reduce((sum, session) => sum + session.minutes, 0);
  const candidates:{score:number;title:string;reason:string;href:string;source:string}[]=[];
  function add(score:number,title:string,reason:string,href:string,source:string) {
    candidates.push({score,title,reason,href,source});
  }
  const action = plan?.nextAction;
  if (action) {
    const late = !!action.dueDate && action.dueDate < day;
    const due = action.dueDate === day;
    const reason = late ? 'Streefdatum verstreken' : due ? 'Streefdatum vandaag' : 'Open actie in Groei';
    add(late ? 100 : due ? 95 : 55, action.title, [reason, action.goal].filter(Boolean).join(' · '),
      '/groei/acties?bewerk=' + encodeURIComponent(action.id), 'Groei');
  } else if (data.groei?.overdueActions) {
    add(100, 'Bekijk verlopen acties', data.groei.overdueActions + ' voorbij de streefdatum', '/groei/acties', 'Groei');
  }
  const nextSession = pendingSessions[0];
  if (nextSession) add(prefs.mode === 'Rust' ? 25 : 85, nextSession.title, nextSession.minutes + ' min gepland voor vandaag', '/sport/planning#plan-' + encodeURIComponent(nextSession.id), 'Sport');
  if(data.groei?.habitsOpenToday) add(morning?88:69,'Kies een gewoonte',data.groei.habitsOpenToday+' dagelijkse gewoontes open','/groei/gewoontes','Groei');
  if(data.maaltijden && data.maaltijden.plannedToday>data.maaltijden.eatenToday) add(65,'Bekijk je maaltijdplan','Er staan nog geplande maaltijden open','/voeding/planning','Voeding');
  if(evening && !data.dagboekDates.some(d=>d.date===day)) add(90,'Sluit je dag af','Vandaag nog geen reflectie','/lichaam/dagboek/schrijven','Dagboek');
  if(data.kennis?.inProgress && !data.kennis.minutesThisWeek) add(50,'Plan een leermoment','Deze week nog geen minuten bij lopende bronnen','/kennis/logboek','Kennis');
  const inboxItem = plan?.inbox[0];
  if (inboxItem && plan) {
    add(45, 'Verwerk je inbox', plan.inbox.length + ' acties wachten op uitwerking',
      '/groei/acties?filter=inbox&bewerk=' + encodeURIComponent(inboxItem.id), 'Groei');
  }
  if(!action && data.groei?.openActions && !candidates.some(c=>c.href==='/groei/acties')) add(55,'Kies je volgende actie',data.groei.openActions+' open acties','/groei/acties','Groei');
  if(review>=2 || prefs.mode==='Review') add(prefs.mode==='Review'?110:60,'Bekijk je doelen',reviews[review]+' volgens je ritme','/groei/evaluaties','Groei');
  if(!candidates.length) add(1,'Bepaal je focus','Er is geen urgente actie gevonden','/groei/doelen','Groei');
  candidates.sort((a,b)=>b.score-a.score);
  const choices = prefs.suggestions ? candidates.filter(candidate => !prefs.ignored.includes(candidate.href)) : [];
  return { day, review, minutes, pendingSessions, choices, focus: choices.find(candidate => candidate.href === prefs.selection) ?? choices[0], evening, morning };
}

export function timeline(data:DashboardData, day:string) {
  const events=[...(data.dayPlan?.milestones??[])];
  for(const [source,href,dates] of [
    ['Reflectie','/lichaam/dagboek',data.dagboekDates],['Kracht','/kracht',data.krachtDates],['Duur','/duur',data.duurTotals],
    ['Sport','/sport',data.activities.map(a=>({date:localDateKey(new Date(a.startedAt))}))],
    ['Gewoonte','/groei/gewoontes',data.checks]
  ] as const) for(const entry of dates) events.push({date:entry.date,source,href});
  return events.filter(e=>e.date<=day).sort((a,b)=>b.date.localeCompare(a.date));
}
export function compareDays(events:{date:string}[],day:string,n:number) {
  const from=shiftDate(day,1-n), previous=shiftDate(day,1-2*n);
  const unique=(start:string,end:string)=> new Set(events.filter(e=>e.date>=start&&e.date<=end).map(e=>e.date)).size;
  return {from,previous,current:unique(from,day),before:unique(previous,shiftDate(from,-1))};
}
