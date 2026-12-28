import { spawn } from 'child_process';
import { pipeline } from 'stream/promises';
import { Readable, Writable } from 'stream';

export async function runFfmpeg(args: string[], output: Writable, input?: Readable): Promise<void> {
    const proc = spawn('ffmpeg',
        ['-hide_banner', '-loglevel', 'error', ...args, '-f', 'mp3', 'pipe:1']);

    let stderr = '';
    proc.stderr.on('data', (chunk) => stderr = (stderr + chunk).slice(-4_000));

    const exited = new Promise<void>((res, rej) => {
        proc.on('error', rej);
        proc.on('close', (code) => code === 0 ? res() : rej(new Error(`ffmpeg exited with ${code}: ${stderr}`)));
    });

    if (input) {
        pipeline(input, proc.stdin).catch(() => {});
    }

    try {
        await Promise.all([exited, pipeline(proc.stdout, output)]);
    } finally {
        proc.kill(); // no-op if it already exited
    }
}
