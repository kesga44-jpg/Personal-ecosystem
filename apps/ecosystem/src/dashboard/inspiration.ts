const prompts = [
  ['Kleine stappen tellen ook.', 'Welke kleine stap brengt je vandaag dichter bij je doel?'],
  ['Aandacht is een keuze.', 'Waar wil je vandaag bewust tijd voor maken?'],
  ['Ruimte maken is ook vooruitgang.', 'Wat kun je vandaag weglaten?'],
  ['Herhaling maakt groei zichtbaar.', 'Welke gewoonte verdient vandaag aandacht?'],
  ['Nieuwsgierigheid opent mogelijkheden.', 'Wat zou je vandaag willen leren?'],
  ['Rust hoort bij vooruitgang.', 'Waar kun je vandaag ruimte voor herstel maken?'],
  ['Een bewuste keuze is een goed begin.', 'Wat zou vandaag betekenisvol maken?']
] as const;

export function dailyInspiration(date: string) {
  const day = Date.parse(date + 'T00:00:00Z') / 86400000;
  const index = Number.isFinite(day) ? ((Math.floor(day) % prompts.length) + prompts.length) % prompts.length : 0;
  const [quote, question] = prompts[index]!;
  return { quote, question };
}
