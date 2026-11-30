import Koa from 'koa'
import { getEastLocation, getWestLocation } from './get-location';
import { processData } from './process-data';
import fs from 'fs';

const app = new Koa();

app.use(async (ctx, next) => {
  ctx.path = ctx.path.toLowerCase().trim().replace(/\/+$/, '');
  await next();
})

app.use(async ctx => {
  if (ctx.path === '/east') {
    ctx.body = await getEastLocation();
  } else if (ctx.path === '/west') {
    ctx.body = await getWestLocation();
  } else {
    ctx.body = fs.readFileSync('./src/public/index.html', 'utf-8');
  }
  // ctx.body = await getLocation();
});

app.listen(3000);

setInterval(async () => {
})
console.log('Server running on http://localhost:3000');
