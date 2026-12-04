'use strict';

/**
 * Validation of the video encoding options coming from the GUI and
 * selection of the matching ffmpeg option blocks from conf/live.json.
 *
 * Every value ends up inside an ffmpeg argument, so anything that is not
 * on an allow-list (or a plain integer within range) is replaced by a default.
 */

const BITRATE_MIN = 100;      // kbit/s
const BITRATE_MAX = 200000;   // kbit/s (200 Mbit/s)

const CODECS = ['copy', 'h264', 'h264_nvenc'];
const FPS = ['60', '59.94', '50', '30', '29.97', '25', '24'];

const X264 = {
    presets: ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium', 'slow', 'slower', 'veryslow', 'placebo'],
    profiles: ['auto', 'baseline', 'main', 'high'],
    tunes: ['none', 'animation', 'fastdecode', 'film', 'grain', 'stillimage', 'zerolatency'],
    defaults: {preset: 'ultrafast', profile: 'auto', tune: 'none'}
};

const NVENC = {
    presets: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'],
    profiles: ['auto', 'baseline', 'main', 'high'],
    tunes: ['none', 'hq', 'll', 'ull'],
    defaults: {preset: 'p4', profile: 'high', tune: 'll'}
};

const DEFAULTS = {
    codec: 'copy',
    preset: 'ultrafast',
    bitrate: '4096',
    fps: '25',
    profile: 'auto',
    tune: 'none'
};

function pick(value, allowed, fallback) {
    value = String(value);
    return allowed.indexOf(value) !== -1 ? value : fallback;
}

/**
 * Returns a sanitized copy of the video options.
 * @param {object} video options.video as sent by the GUI or stored in the DB
 * @returns {object}
 */
function sanitize(video) {
    video = video || {};

    let codec = pick(video.codec, CODECS, DEFAULTS.codec);
    let rules = codec === 'h264_nvenc' ? NVENC : X264;

    let bitrate = parseInt(video.bitrate, 10);
    if(isNaN(bitrate) || String(bitrate) !== String(video.bitrate).trim()) {
        bitrate = parseInt(DEFAULTS.bitrate, 10);
    }
    bitrate = Math.min(Math.max(bitrate, BITRATE_MIN), BITRATE_MAX);

    let result = Object.assign({}, video, {
        codec: codec,
        preset: pick(video.preset, rules.presets, rules.defaults.preset),
        bitrate: String(bitrate),
        fps: pick(video.fps, FPS, DEFAULTS.fps),
        profile: pick(video.profile, rules.profiles, rules.defaults.profile),
        tune: pick(video.tune, rules.tunes, rules.defaults.tune)
    });

    return result;
}

/**
 * Names of the ffmpeg option blocks (conf/live.json) for an encoding codec.
 * Returns null for 'copy'.
 * @param {object} video sanitized video options
 * @returns {string[]|null}
 */
function encoderOptions(video) {
    let options = [];

    if(video.codec === 'h264') {
        options.push('video_codec_h264');
        if(video.profile !== 'auto') {
            options.push('video_codec_h264_profile');
        }
        if(video.tune !== 'none') {
            options.push('video_codec_h264_tune');
        }
        return options;
    }

    if(video.codec === 'h264_nvenc') {
        options.push('video_codec_h264_nvenc');
        if(video.profile !== 'auto') {
            options.push('video_codec_nvenc_profile');
        }
        if(video.tune !== 'none') {
            options.push('video_codec_nvenc_tune');
        }
        return options;
    }

    return null;
}

module.exports = {
    BITRATE_MIN,
    BITRATE_MAX,
    DEFAULTS,
    sanitize,
    encoderOptions,
    isNvenc: (codec) => codec === 'h264_nvenc'
};
