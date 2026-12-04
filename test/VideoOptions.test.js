const assert = require('assert');
const V = require("../src/classes/VideoOptions");
let s;
s = V.sanitize({codec:'h264_nvenc', bitrate:'5500', preset:'p5', fps:'60', profile:'high', tune:'ull'});
assert.deepStrictEqual([s.codec,s.bitrate,s.preset,s.fps,s.profile,s.tune],['h264_nvenc','5500','p5','60','high','ull']);
assert.deepStrictEqual(V.encoderOptions(s),['video_codec_h264_nvenc','video_codec_nvenc_profile','video_codec_nvenc_tune']);
// x264 preset on nvenc -> nvenc default
s = V.sanitize({codec:'h264_nvenc', bitrate:'5500', preset:'ultrafast', fps:'25', profile:'auto', tune:'zerolatency'});
assert.strictEqual(s.preset,'p4'); assert.strictEqual(s.tune,'ll');
assert.deepStrictEqual(V.encoderOptions(s),['video_codec_h264_nvenc','video_codec_nvenc_tune']);
// injection attempt
s = V.sanitize({codec:'h264', bitrate:'4000 -f flv rtmp://evil', preset:'ultrafast -x', fps:'25;', profile:'auto', tune:'none'});
assert.strictEqual(s.bitrate,'4096'); assert.strictEqual(s.preset,'ultrafast'); assert.strictEqual(s.fps,'25');
// clamping and numbers
assert.strictEqual(V.sanitize({codec:'h264', bitrate:50}).bitrate,'100');
assert.strictEqual(V.sanitize({codec:'h264', bitrate:999999}).bitrate,'200000');
assert.strictEqual(V.sanitize({codec:'h264', bitrate:7777}).bitrate,'7777');
assert.strictEqual(V.sanitize({codec:'rm -rf'}).codec,'copy');
assert.strictEqual(V.encoderOptions(V.sanitize({codec:'copy'})),null);
assert.strictEqual(V.sanitize(undefined).codec,'copy');
console.log('all tests passed');
