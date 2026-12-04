'use strict';

const execFile = require('child_process').execFile;
const logger = require('./Logger')('Hardware');

/**
 * Detects hardware encoders at startup. The result is sent to the GUI so that
 * it only offers NVENC when a usable NVIDIA GPU is present.
 */
class Hardware {
    static run(cmd, args, timeout) {
        return new Promise((resolve) => {
            execFile(cmd, args, {timeout: timeout}, (error, stdout, stderr) => {
                resolve({ok: !error, stdout: String(stdout || ''), stderr: String(stderr || '')});
            });
        });
    }

    static detect() {
        // A short real encode is the only reliable test: the encoder can be
        // compiled in while the driver or the GPU is missing in the container.
        let nvencTest = Hardware.run('ffmpeg', [
            '-hide_banner', '-loglevel', 'error',
            '-f', 'lavfi', '-i', 'color=c=black:s=320x240:r=25',
            '-frames:v', '5',
            '-c:v', 'h264_nvenc',
            '-f', 'null', '-'
        ], 20000);

        let gpuName = Hardware.run('nvidia-smi', ['--query-gpu=name,driver_version', '--format=csv,noheader'], 5000);

        return Promise.all([nvencTest, gpuName]).then((r) => {
            Hardware.info.nvenc = r[0].ok;
            Hardware.info.gpu = r[1].ok ? r[1].stdout.trim().split('\n')[0] : '';

            if(Hardware.info.nvenc) {
                logger.info('NVENC available' + (Hardware.info.gpu ? ': ' + Hardware.info.gpu : ''));
            }
            else {
                logger.info('NVENC not available, only software encoding (libx264)');
                logger.debug('NVENC test output: ' + r[0].stderr.trim());
            }

            return Hardware.info;
        });
    }
}

Hardware.info = {
    nvenc: false,
    gpu: ''
};

module.exports = Hardware;
