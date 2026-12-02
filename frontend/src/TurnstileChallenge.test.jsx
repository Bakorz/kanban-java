import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App.jsx';
import { mockAuth } from './testAuth.js';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it.each([
  ['/login', 'Log in', 'signInWithPassword'],
  ['/register', 'Create account', 'signUp'],
  ['/forgot-password', 'Send recovery link', 'resetPasswordForEmail'],
])('requires and forwards a fresh token at %s', async (path, label, method) => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'test-site-key');
  const widget = { render: vi.fn(() => 'widget-id'), remove: vi.fn() };
  vi.stubGlobal('turnstile', widget);
  const { client } = mockAuth();
  client.auth[method].mockResolvedValue({ data: {}, error: null });
  render(<MemoryRouter initialEntries={[path]}><App authClient={client} /></MemoryRouter>);
  fireEvent.change(await screen.findByLabelText('Email (required)'), { target: { value: 'test@example.com' } });
  if (method !== 'resetPasswordForEmail') fireEvent.change(screen.getByLabelText('Password (required)'), { target: { value: 'not-a-real-password' } });
  const button = screen.getByRole('button', { name: label });
  expect(button).toBeDisabled();
  fireEvent.submit(button.form);
  expect(client.auth[method]).not.toHaveBeenCalled();
  await waitFor(() => expect(widget.render).toHaveBeenCalledOnce());
  const options = widget.render.mock.calls[0][1];
  act(() => options.callback('expired-token'));
  expect(button).toBeEnabled();
  act(() => options['expired-callback']());
  expect(button).toBeDisabled();
  act(() => options.callback('fresh-token'));
  fireEvent.submit(button.form);
  await waitFor(() => expect(client.auth[method]).toHaveBeenCalledOnce());
  const args = client.auth[method].mock.calls[0];
  expect(method === 'resetPasswordForEmail' ? args[1] : args[0].options).toMatchObject({ captchaToken: 'fresh-token' });
});
