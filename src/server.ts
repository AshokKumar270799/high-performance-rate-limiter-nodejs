import { createApp } from "./core/app";

const DEFAULT_PORT = 3000;

const port = Number(process.env.PORT ?? DEFAULT_PORT);
const app = createApp();

app.listen(port, () => {
  console.log(`Rate limiter service listening on port ${port}`);
});
