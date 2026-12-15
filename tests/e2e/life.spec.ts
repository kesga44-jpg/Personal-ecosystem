import { test, expect } from '@playwright/test';

for (const width of [375,1280]) {
  test('PE daily focus, privacy and capture at '+width, async ({page})=>{
    await page.setViewportSize({width,height:812});
    await page.goto('http://127.0.0.1:4177/');
    const home=page.locator('.pe-life');
    await expect(home.locator('section')).toHaveCount(6);
    await expect(home.getByText('Dagritme en privacy',{exact:true})).toBeVisible();
    await home.getByText('Dagritme en privacy',{exact:true}).click();
    await home.locator('label').filter({hasText:'Modus'}).locator('select').selectOption('Rust');
    await expect(home.locator('section')).toHaveCount(2);
    await page.reload();
    await expect(home.locator('section')).toHaveCount(2);
    await home.getByText('Dagritme en privacy',{exact:true}).click();
    await home.getByRole('button',{name:'Voorkeuren herstellen'}).click();
    await expect(home.locator('section')).toHaveCount(6);
    await expect(home.getByText(/tijdlijn aanzetten/)).toBeVisible();
    expect(await home.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await page.keyboard.press('Control+k');
    const capture=page.getByRole('dialog',{name:'Snel vastleggen'});
    await capture.getByLabel('Idee of actie').fill('Mijn proefactie');
    await capture.getByRole('button',{name:'Als actie bewaren'}).click();
    await expect(capture.getByText(/Lokaal bewaard/)).toBeVisible();
    await capture.getByRole('button',{name:'Sluiten'}).click();
    await home.getByText('Inbox · actie 1 verwerken').click();
    await expect.poll(()=>page.locator('input').evaluateAll(nodes=>nodes.map(el=>(el as HTMLInputElement).value))).toContain('Mijn proefactie');
  });
}
