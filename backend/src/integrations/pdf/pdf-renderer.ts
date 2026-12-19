import { Injectable, Logger, Inject, type OnModuleDestroy } from '@nestjs/common';
import puppeteer, { type Browser } from 'puppeteer-core';
import { ENV, type Env } from '../../config/env.js';

export abstract class PdfRenderer {
  abstract render(html: string): Promise<Buffer>;
}

const TIME_LIMIT = 20_000;

/**
 * Prints HTML with JavaScript off and the network closed: only data: URLs load,
 * so a crafted document cannot make the server fetch anything (SECURITY.md 6).
 */
@Injectable()
export class ChromiumPdf extends PdfRenderer implements OnModuleDestroy {
  private readonly logger = new Logger('Pdf');
  private browser?: Promise<Browser>;
  private queue: Promise<unknown> = Promise.resolve();
  /** URLs refused during the last render. Read by the security tests. */
  refused: string[] = [];

  constructor(@Inject(ENV) private readonly env: Env) {
    super();
  }

  /** One document at a time, so a burst cannot exhaust memory. */
  render(html: string): Promise<Buffer> {
    const job = this.queue.then(() => this.print(html));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async open(): Promise<Browser> {
    const current = await this.browser?.catch(() => undefined);
    if (current?.connected) return current;
    this.browser = puppeteer.launch({
      executablePath: this.env.CHROMIUM_PATH,
      headless: true,
      timeout: TIME_LIMIT,
      args: ['--disable-extensions', '--disable-background-networking', '--no-first-run', '--disable-dev-shm-usage'],
    });
    return this.browser;
  }

  private async print(html: string): Promise<Buffer> {
    const context = await (await this.open()).createBrowserContext();
    this.refused = [];
    try {
      const page = await context.newPage();
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        const url = request.url();
        if (url.startsWith('data:') || url === 'about:blank') return void request.continue();
        this.refused.push(url);
        void request.abort('blockedbyclient');
      });
      await page.setContent(html, { waitUntil: 'load', timeout: TIME_LIMIT });
      return Buffer.from(
        await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true, timeout: TIME_LIMIT }),
      );
    } finally {
      await context.close().catch((e: unknown) => this.logger.warn(`could not close page: ${String(e)}`));
    }
  }

  async onModuleDestroy() {
    const browser = await this.browser?.catch(() => undefined);
    await browser?.close();
  }
}
