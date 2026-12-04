/**
 * @file holds the AngularJS mainController
 * @link https://github.com/datarhei/restreamer
 * @copyright 2015 datarhei.org
 * @license Apache-2.0
 */
'use strict';

window.angular.module('Main').controller('mainController',
    ['ws', '$scope', '$location', '$rootScope', '$stateParams', 'config', 'loggerService', function mainController (ws, $scope, $location, $rootScope, $stateParams, config, logger) {
        let setup = false;
        let player = null;
        let posterPlugin = null;

        $scope.config = config;

        const updateSnapshot = () => {
            if (posterPlugin !== null) {
                posterPlugin.options.poster = 'images/live.jpg?t=' + String(new Date().getTime());
                if (!player.isPlaying()) {
                    posterPlugin.render();
                }
            }
        };

        const initClappr = () => {
            const plugins = [];
            if($scope.reStreamerData.options.player.statistics == true) {
                plugins.push(ClapprNerdStats);
                plugins.push(ClapprStats);
            }

            const config = {
                source: 'hls/live.stream.m3u8',
                parentId: '#player',
                baseUrl: 'libs/scripts/',
                poster: 'images/live.jpg?t=' + String(new Date().getTime()),
                mediacontrol: {
                    seekbar: $scope.reStreamerData.options.player.color,
                    buttons: $scope.reStreamerData.options.player.color
                },
                height: '100%',
                width: '100%',
                disableCanAutoPlay: true,
                autoPlay: $scope.reStreamerData.options.player.autoplay,
                mute: $scope.reStreamerData.options.player.mute,
                plugins: plugins,
                clapprStats: {
                    runEach: 1000,
                    onReport: (metrics) => {},
                },
                clapprNerdStats: {
                    shortcut: ['command+shift+s', 'ctrl+shift+s'],
                    iconPosition: 'top-right'
                }
            };

            if($scope.reStreamerData.options.player.logo.image.length != 0) {
                config.watermark = $scope.reStreamerData.options.player.logo.image;
                config.position = $scope.reStreamerData.options.player.logo.position;

                if($scope.reStreamerData.options.player.logo.link.length != 0) {
                    config.watermarkLink = $scope.reStreamerData.options.player.logo.link;
                }
            }

            $('#player').empty();

            player = new window.Clappr.Player(config);
            posterPlugin = player.core.mediaControl.container.getPlugin('poster');
            player.on(window.Clappr.Events.PLAYER_STOP, () => {
                posterPlugin.render();
            });
        };

        $scope.optionalOutputInputInvalid = false;
        $scope.nginxRepeatStreamInputInvalid = false;

        $scope.reStreamerData = {
            options: {
                rtspTcp: false,
                video: {
                    codec: 'copy',
                    preset: 'ultrafast',
                    bitrate: '4096',
                    profile: 'auto',
                    tune: 'none'
                },
                audio: {
                    codec: 'copy',
                    preset: 'silence',
                    bitrate: 64,
                    channels: 'mono',
                    sampling: 41000
                },
                player: {
                    autoplay: false,
                    mute: false,
                    statistics: false,
                    color: '#3daa48',
                    logo: {
                        image: '',
                        position: 'bottom-right',
                        link: ''
                    }
                },
                output: {
                    type: 'rtmp',
                    rtmp: {},
                    hls: {
                        method: 'POST'
                    }
                }
            },
            states: {
                repeatToLocalNginx: {
                    type: '',
                    message: ''
                },
                repeatToOptionalOutput: {
                    type: '',
                    message: ''
                }
            },
            userActions: {
                repeatToLocalNginx: '',
                repeatToOptionalOutput: ''
            },
            progresses: {
                repeatToLocalNginx: '',
                repeatToOptionalOutput: ''
            },
            addresses: {
                optionalOutputAddress: '',
                srcAddress: ''
            },
        };

        $rootScope.windowProtocol = window.location.protocol;
        $rootScope.windowLocationPort = window.location.port ? `:${window.location.port}` : '';
        $rootScope.windowLocationPath = window.location.pathname;

        $scope.optionalOutput = '';

        /*
         * Hardware encoding (NVENC) and custom video bitrate
         */
        $scope.hardware = {
            nvenc: false,
            gpu: ''
        };

        $scope.bitrateLimits = {
            min: 100,
            max: 200000
        };

        $scope.videoBitratePresets = [
            {value: '32768', label: '32 Mbit/s'},
            {value: '24576', label: '24 Mbit/s'},
            {value: '20480', label: '20 Mbit/s'},
            {value: '16384', label: '16 Mbit/s'},
            {value: '12288', label: '12 Mbit/s'},
            {value: '8192', label: '8 Mbit/s'},
            {value: '6144', label: '6 Mbit/s'},
            {value: '4096', label: '4 Mbit/s'},
            {value: '2048', label: '2 Mbit/s'},
            {value: '1024', label: '1 Mbit/s'},
            {value: '512', label: '512 Kbit/s'},
            {value: '256', label: '256 Kbit/s'}
        ];

        // GUI-only state, kept outside of reStreamerData because the server replaces that object
        $scope.ui = {
            videoBitrateSelect: '4096',
            videoBitrateCustom: 4096,
            videoBitrateInvalid: false
        };

        const isPresetBitrate = (value) => {
            return $scope.videoBitratePresets.some((p) => p.value === String(value));
        };

        const syncBitrateUi = () => {
            let bitrate = String($scope.reStreamerData.options.video.bitrate);
            if(isPresetBitrate(bitrate)) {
                $scope.ui.videoBitrateSelect = bitrate;
            }
            else {
                $scope.ui.videoBitrateSelect = 'custom';
                $scope.ui.videoBitrateCustom = parseInt(bitrate, 10) || 4096;
            }
        };

        $scope.onVideoBitrateSelect = () => {
            if($scope.ui.videoBitrateSelect === 'custom') {
                $scope.ui.videoBitrateCustom = parseInt($scope.reStreamerData.options.video.bitrate, 10) || 4096;
            }
            $scope.onVideoBitrateCustom();
        };

        $scope.onVideoBitrateCustom = () => {
            let value = $scope.ui.videoBitrateSelect;
            if(value === 'custom') {
                value = $scope.ui.videoBitrateCustom;
            }

            let bitrate = parseInt(value, 10);
            $scope.ui.videoBitrateInvalid = !(Number.isInteger(bitrate) && bitrate >= $scope.bitrateLimits.min && bitrate <= $scope.bitrateLimits.max);
            if(!$scope.ui.videoBitrateInvalid) {
                $scope.reStreamerData.options.video.bitrate = String(bitrate);
            }
        };

        const codecDefaults = {
            h264: {preset: 'ultrafast', profile: 'auto', tune: 'none'},
            h264_nvenc: {preset: 'p4', profile: 'high', tune: 'll'}
        };

        $scope.isNvenc = () => {
            return $scope.reStreamerData.options.video.codec === 'h264_nvenc';
        };

        // presets, profiles and tunes differ between libx264 and NVENC
        $scope.onVideoCodecChange = () => {
            let defaults = codecDefaults[$scope.reStreamerData.options.video.codec];
            if(defaults) {
                Object.assign($scope.reStreamerData.options.video, defaults);
            }
        };

        $scope.showStartButton = (streamType) => {
            return ($scope.reStreamerData.states[streamType].type == 'disconnected');
        };

        $scope.showStopButton = (streamType) => {
            let state = $scope.reStreamerData.states[streamType].type;

            return (state == 'connected' || state == 'connecting' || state == 'error');
        };

        $scope.disableInput = (streamType) => {
            return ($scope.reStreamerData.states[streamType].type != 'disconnected');
        };

        $scope.openPlayer = () => {
            initClappr();

            $('#player-modal').modal('show').on('hide.bs.modal', function closeModal (e) {
                player.stop();
                $(this).off('hide.bs.modal');
                $(this).modal('hide');
                return e.preventDefault();
            });
        };

        /**
         * Configure Websockets
         */

        ws.emit('checkStates'); // check states of hls and rtmp stream

        // prohibit double binding of events
        if (!setup) {
            /*
             * test websockets connection (should print below message to browser console if it works)
             */
            ws.on('updateProgress', (progresses) => {
                $scope.reStreamerData.progresses = progresses;
            });
            ws.on('publicIp', (publicIp) => {
                $rootScope.publicIp = publicIp;
            });
            ws.on('hardware', (hardware) => {
                $scope.hardware = hardware;
            });
            ws.on('updateStreamData', (reStreamerData) => {
                $scope.reStreamerData = reStreamerData;
                syncBitrateUi();
                if ($scope.showStopButton('repeatToOptionalOutput')) {
                    // checkbox
                    $scope.activateOptionalOutput = true;
                }
            });
            ws.on('snapshot', updateSnapshot);
        }

        $scope.startStream = (streamType) => {
            const inputRegex = /^(rtmp(s|t)?|rtsp|https?):\/\//;
            const outputRegexRTMP = /^rtmp(s|t)?:\/\//;
            const outputRegexHLS = /^https?:\/\/.*\.m3u8/;

            var optionalOutput = '';
            if($scope.activateOptionalOutput === true) {
                optionalOutput = $scope.reStreamerData.addresses.optionalOutputAddress;
            }

            if(streamType == 'repeatToOptionalOutput') {
                $scope.optionalOutputInputInvalid = true;

                if($scope.reStreamerData.options.output.type == 'rtmp') {
                    $scope.optionalOutputInputInvalid = !outputRegexRTMP.test(optionalOutput);
                }
                else if($scope.reStreamerData.options.output.type == 'hls') {
                    $scope.optionalOutputInputInvalid = !outputRegexHLS.test(optionalOutput);
                }

                if($scope.optionalOutputInputInvalid) {
                    return;
                }
            }
            else {
                $scope.nginxRepeatStreamInputInvalid = !inputRegex.test($scope.reStreamerData.addresses.srcAddress);
                if($scope.nginxRepeatStreamInputInvalid) {
                    return;
                }

                $scope.onVideoBitrateCustom();
                if($scope.reStreamerData.options.video.codec !== 'copy' && $scope.ui.videoBitrateInvalid) {
                    return;
                }
            }

            ws.emit('startStream', {
                src: $scope.reStreamerData.addresses.srcAddress,
                options: $scope.reStreamerData.options,
                streamType: streamType,
                optionalOutput: optionalOutput
            });
        };

        $scope.stopStream = (streamType) => {
            ws.emit('stopStream', streamType);
        };

        $scope.playerOptions = () => {
            ws.emit('playerOptions', $scope.reStreamerData.options.player);
        };
    }]
);
