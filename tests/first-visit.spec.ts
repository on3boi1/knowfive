import {test,expect} from '@playwright/test';

test('changing theme preserves a disclosure and showcase pause state',async({page})=>{
 const origin=process.env.KNOWFIVE_TEST_ORIGIN||'http://127.0.0.1:5173';
 await page.goto(origin);
 const example=page.locator('details').filter({has:page.getByText('Example round',{exact:false})}).first();
 const summary=example.locator('summary');
 if(await example.evaluate(el=>el.hasAttribute('open')))await summary.click();
 await page.getByRole('button',{name:'Pause showcase'}).click();
 await page.getByRole('button',{name:/Switch to .* theme/}).click();
 await expect(example).not.toHaveAttribute('open','');
 await expect(page.getByRole('button',{name:'Resume showcase'})).toBeVisible();
});
