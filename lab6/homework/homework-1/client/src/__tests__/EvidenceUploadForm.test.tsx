import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { UploadFn } from '../lib/directUpload';
import { MAX_UPLOAD_BYTES } from '../types/upload';
import { fakeApi, fakeAuth, renderWithServices } from './testUtils';

const alice = fakeAuth({ uid: 'uid-alice', displayName: 'alice' });
const image = (size = 2048, type = 'image/png') => {
  const f = new File(['png'], 'evidence.png', { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

describe('EvidenceUploadForm', () => {
  it('signs, uploads with progress, then shows the confirmed post exactly once', async () => {
    const api = fakeApi();
    let release!: () => void;
    const upload: UploadFn = vi.fn(async (_file, _signed, onProgress) => {
      onProgress(30);
      await new Promise<void>((r) => (release = r));
      onProgress(100);
      return 'https://res.cloudinary.com/demo/image/upload/v1/lab6-hw1/uid-alice/posts/0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8.jpg';
    });
    renderWithServices(<App />, { api, auth: alice, upload });
    await screen.findByText('No evidence posted yet.');

    await userEvent.upload(screen.getByLabelText(/Evidence image/), image());
    await userEvent.type(screen.getByLabelText('Caption'), 'Camera footage still');
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    // Optimistic card + live progress while the upload runs.
    expect(await screen.findByText('Uploading 30%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Upload progress' })).toHaveAttribute('value', '30');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(api.signUpload).toHaveBeenCalledWith({ mimeType: 'image/png', size: 2048, purpose: 'post' });

    release();
    expect(await screen.findByText('Evidence posted.')).toBeInTheDocument();
    expect(api.createPost).toHaveBeenCalledWith({
      caption: 'Camera footage still',
      mediaUrl: expect.stringMatching(/^https:\/\/res\.cloudinary\.com\//),
    });
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('blocks a file over 5 MB before asking for a signature', async () => {
    const api = fakeApi();
    renderWithServices(<App />, { api, auth: alice });
    await userEvent.upload(screen.getByLabelText(/Evidence image/), image(MAX_UPLOAD_BYTES + 1));
    await userEvent.type(screen.getByLabelText('Caption'), 'too big');
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('5 MB or smaller');
    expect(screen.getByLabelText(/Evidence image/)).toHaveAttribute('aria-invalid', 'true');
    expect(api.signUpload).not.toHaveBeenCalled();
  });

  it('requires a caption (Zod) before any network call', async () => {
    const api = fakeApi();
    renderWithServices(<App />, { api, auth: alice });
    await userEvent.upload(screen.getByLabelText(/Evidence image/), image());
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Write a caption');
    expect(api.signUpload).not.toHaveBeenCalled();
  });

  it('rolls back the optimistic card when the signature request is rejected', async () => {
    const api = fakeApi({ signUpload: vi.fn(async () => Promise.reject(new Error('Invalid or expired token'))) });
    renderWithServices(<App />, { api, auth: alice });
    await screen.findByText('No evidence posted yet.');
    await userEvent.upload(screen.getByLabelText(/Evidence image/), image());
    await userEvent.type(screen.getByLabelText('Caption'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid or expired token');
    await waitFor(() => expect(screen.queryAllByRole('article')).toHaveLength(0));
  });

  it('posts a 24-hour story into the carousel', async () => {
    const api = fakeApi();
    renderWithServices(<App />, { api, auth: alice });
    await userEvent.click(screen.getByRole('radio', { name: '24-hour story' }));
    await userEvent.upload(screen.getByLabelText(/Evidence image/), image(1000, 'image/webp'));
    await userEvent.type(screen.getByLabelText('Story label'), 'Gate 3 tonight');
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText('Story posted for 24 hours.')).toBeInTheDocument();
    expect(api.signUpload).toHaveBeenCalledWith(expect.objectContaining({ purpose: 'story', mimeType: 'image/webp' }));
    expect(screen.getByRole('img', { name: 'Gate 3 tonight' })).toBeInTheDocument();
  });

  it('is only shown to signed-in users', async () => {
    renderWithServices(<App />);
    await screen.findByText('No evidence posted yet.');
    expect(screen.queryByRole('heading', { name: 'Post evidence' })).not.toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Sign in' })).toBeInTheDocument();
  });
});
