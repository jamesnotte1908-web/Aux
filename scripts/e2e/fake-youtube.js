// Test double for the YouTube IFrame API, used only by the offline screenshot/e2e script
// (the sandbox cannot reach youtube.com). Mimics the subset of YT.Player the app uses.
(function () {
  const S = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
  function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  class Player {
    constructor(el, opts) {
      const node = typeof el === 'string' ? document.getElementById(el) : el;
      this.box = document.createElement('div');
      this.box.style.cssText = 'width:100%;height:100%;background:#111 center/cover no-repeat;position:relative;font:600 12px Inter,sans-serif;color:#fff';
      this.label = document.createElement('div');
      this.label.style.cssText = 'position:absolute;left:10px;bottom:8px;background:rgba(0,0,0,.6);padding:3px 8px;border-radius:999px';
      this.box.appendChild(this.label);
      node.replaceWith(this.box);
      this.opts = opts; this.state = S.UNSTARTED; this.t = 0; this.dur = 0; this.vid = null; this.end = null;
      window.__ytCalls = window.__ytCalls || [];
      setTimeout(() => opts.events && opts.events.onReady && opts.events.onReady({ target: this }), 50);
      setInterval(() => {
        if (this.state === S.PLAYING) {
          this.t += 0.1;
          if (this.end && this.t >= this.end) { this.t = this.end; this._set(S.ENDED); }
        }
        if (this.vid) this.label.textContent = (this.state === S.PLAYING ? '▶ ' : '❚❚ ') + this.t.toFixed(1) + 's';
      }, 100);
    }
    _set(s) { this.state = s; const e = this.opts.events; e && e.onStateChange && e.onStateChange({ data: s, target: this }); }
    _load(a, play) {
      this.vid = a.videoId; this.t = a.startSeconds || 0; this.end = a.endSeconds || null;
      this.dur = 180 + (hash(a.videoId) % 150);
      window.__ytCalls.push({ fn: play ? 'loadVideoById' : 'cueVideoById', ...a });
      this.box.style.backgroundImage = `url(https://i.ytimg.com/vi/${a.videoId}/hqdefault.jpg)`;
      if (play) this.playVideo(); else this._set(S.CUED);
    }
    loadVideoById(a) { this._load(a, true); }
    cueVideoById(a) { this._load(a, false); }
    playVideo() { if (!this.vid) return; this._set(S.BUFFERING); setTimeout(() => this._set(S.PLAYING), 150); }
    pauseVideo() { if (this.state === S.PLAYING || this.state === S.BUFFERING) this._set(S.PAUSED); }
    seekTo(s) { this.t = s; window.__ytCalls.push({ fn: 'seekTo', s }); }
    getCurrentTime() { return this.t; }
    getDuration() { return this.vid ? this.dur : 0; }
    mute() {} unMute() {} setVolume() {}
  }
  window.YT = { Player, PlayerState: S };
  setTimeout(() => window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady(), 0);
})();
