import { useEffect, useRef, useState } from 'react';

const source = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = source;
    script.async = true;
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      reject(new Error('Turnstile unavailable'));
    };
    const timer = setTimeout(fail, 12000);
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    document.head.append(script);
  }).catch((error) => { loading = undefined; throw error; });
  return loading;
}

export function TurnstileChallenge({ siteKey, onToken }) {
  const container = useRef(null);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState('loading');
  useEffect(() => {
    let live = true;
    let api;
    let id;
    function fail() {
      if (!live) return;
      onToken('');
      setStatus('error');
    }
    const timer = setTimeout(fail, 20000);
    loadTurnstile().then((widget) => {
      if (!live) return;
      api = widget;
      id = api.render(container.current, {
        sitekey: siteKey,
        size: 'flexible',
        theme: 'auto',
        callback(token) {
          if (!live) return;
          clearTimeout(timer);
          onToken(token);
          setStatus('ready');
        },
        'expired-callback'() {
          if (!live) return;
          clearTimeout(timer);
          onToken('');
          setStatus('expired');
        },
        'error-callback': fail,
        'timeout-callback': fail,
      });
    }).catch(fail);
    return () => {
      live = false;
      clearTimeout(timer);
      if (id != null) api.remove(id);
    };
  }, [siteKey, onToken, retry]);

  return <div className="auth-verification">
    <div ref={container} />
    {(status === 'error' || status === 'expired') && <div>
      <p role="alert">{status === 'expired' ? 'Verification expired.' : 'Human verification is unavailable.'}</p>
      <button type="button" onClick={() => { onToken(''); setStatus('loading'); setRetry((value) => value + 1); }}>Retry verification</button>
    </div>}
  </div>;
}
