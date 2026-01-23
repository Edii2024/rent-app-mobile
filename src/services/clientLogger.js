import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_API = '/api/client-logs';

class ClientLogger {
  constructor(opts = {}) {
    this.apiUrl = opts.apiUrl || DEFAULT_API;
    this.getToken = opts.getToken || (async () => {
      try { return await AsyncStorage.getItem('api_token'); } catch { return null; }
    });
    this.queue = [];
    this.batchSize = opts.batchSize || 20;
    this.flushInterval = opts.flushInterval || 5000; // ms
    this.sampleRate = typeof opts.sampleRate === 'number' ? opts.sampleRate : 1.0;
    this._orig = null;
    this.timer = setInterval(() => this.flush(), this.flushInterval);
  }

  add(level, message, context = {}) {
    if (Math.random() > this.sampleRate) return;
    const entry = {
      level,
      message: typeof message === 'string' ? message : JSON.stringify(message),
      context,
      platform: Platform.OS,
      timestamp: new Date().toISOString(),
    };
    this.queue.push(entry);
    if (this.queue.length >= this.batchSize) this.flush();
  }

  async flush() {
    if (!this.queue.length) return;
    const batch = this.queue.splice(0, this.queue.length);
    const token = await this.getToken();
    try {
      await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          level: 'info',
          message: 'client_batch',
          context: { batch },
        }),
      });
    } catch (e) {
      // network failed — requeue
      this.queue.unshift(...batch);
    }
  }

  wrapConsole() {
    if (this._orig) return; // already wrapped
    this._orig = {
      log: console.log.bind(console),
      warn: console.warn.bind(console),
      error: console.error.bind(console),
    };

    console.log = (...args) => {
      this._orig.log(...args);
      this.add('info', args.map(String).join(' '));
    };

    console.warn = (...args) => {
      this._orig.warn(...args);
      this.add('warning', args.map(String).join(' '));
    };

    console.error = (...args) => {
      this._orig.error(...args);
      this.add('error', args.map(String).join(' '));
    };
  }

  restoreConsole() {
    if (!this._orig) return;
    console.log = this._orig.log;
    console.warn = this._orig.warn;
    console.error = this._orig.error;
    this._orig = null;
  }

  stop() {
    clearInterval(this.timer);
    this.flush();
  }
}

const logger = new ClientLogger();
export default logger;
