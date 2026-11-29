import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Assistant } from './Assistant';
import { StrictMode } from 'react';

afterEach(() => { cleanup(); vi.useRealTimers(); });
it('finishes review when mounted active after saving or reopening under StrictMode', async () => {
  vi.useFakeTimers();
  const onRetrieve = vi.fn();
  render(<StrictMode><Assistant active selectionId="725:فيلا سكنية" onRetrieve={onRetrieve} onOpen3D={vi.fn()} onSource={vi.fn()} /></StrictMode>);
  await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
  expect(onRetrieve).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('textbox', { name: 'رسالتك للمساعد' })).toBeEnabled();
});
it('stops failed retrieval and lets the user retry without replaying a completed review', async () => {
  vi.useFakeTimers();
  const onRetrieve = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('source failure')).mockResolvedValue(undefined);
  const onReviewError = vi.fn();
  render(<Assistant active selectionId="725:فيلا سكنية" onRetrieve={onRetrieve} onReviewError={onReviewError} onOpen3D={vi.fn()} onSource={vi.fn()} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
  expect(onRetrieve).toHaveBeenCalledTimes(1);
  expect(onReviewError).toHaveBeenLastCalledWith('تعذر إكمال مراجعة المصادر التنظيمية. حاول مرة أخرى.');
  expect(screen.getByRole('textbox', { name: 'رسالتك للمساعد' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
  await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
  expect(onRetrieve).toHaveBeenCalledTimes(2);
  expect(onReviewError).toHaveBeenLastCalledWith(null);
  expect(screen.getByRole('log').textContent).toContain('75%');
});
it('ends loading after a retrieval never resolves', async () => {
  vi.useFakeTimers();
  const onReviewError = vi.fn();
  render(<Assistant active selectionId="725:فيلا سكنية" onRetrieve={() => new Promise<void>(() => {})} onReviewError={onReviewError} onOpen3D={vi.fn()} onSource={vi.fn()} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(16000); });
  expect(onReviewError).toHaveBeenLastCalledWith('تعذر إكمال مراجعة المصادر التنظيمية. حاول مرة أخرى.');
  expect(screen.getByRole('textbox', { name: 'رسالتك للمساعد' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeEnabled();
});
it('automatically reports requirements and conflicts once, then accepts follow-up input', () => {
  vi.useFakeTimers();
  const onRetrieve = vi.fn();
  const props = { active: false, selectionId: null as string | null, onRetrieve, onOpen3D: vi.fn(), onSource: vi.fn() };
  const view = render(<Assistant {...props} />);
  act(() => vi.advanceTimersByTime(4000));
  expect(onRetrieve).not.toHaveBeenCalled();
  view.rerender(<Assistant {...props} active selectionId="725:villa" />);
  act(() => vi.advanceTimersByTime(4000));
  expect(onRetrieve).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('log').textContent).toContain('70%');
  expect(screen.getByRole('log').textContent).toContain('75%');
  fireEvent.click(screen.getAllByRole('button', { name: 'المصدر 2، صفحة 18' })[0] as HTMLElement);
  expect(props.onSource).toHaveBeenCalledWith({ documentId: 'residential', page: 18 });
  fireEvent.click(screen.getByRole('button', { name: 'تكبير المساعد' }));
  fireEvent.click(screen.getByRole('button', { name: 'استعادة المساعد' }));
  expect(screen.getByRole('textbox', { name: 'رسالتك للمساعد' })).toBeEnabled();
  view.rerender(<Assistant {...props} active selectionId="725:villa" onRetrieve={() => onRetrieve()} />);
  act(() => vi.advanceTimersByTime(4000));
  expect(onRetrieve).toHaveBeenCalledTimes(1);
});
it('reports uploaded files as unsupported and demo plans as an independent scenario', () => {
  const props = { active: true, selectionId: null, onRetrieve: vi.fn(), onOpen3D: vi.fn(), onSource: vi.fn() };
  const view = render(<Assistant {...props} planEvent={{ id: 1, supported: false }} />);
  expect(screen.getByRole('log').textContent).toContain('لا يدعم العرض التجريبي تحليل محتوى الملفات العشوائية');
  view.rerender(<Assistant {...props} planEvent={{ id: 2, supported: true }} />);
  expect(screen.getByRole('log').textContent).toContain('محاكاة فحص المخطط النموذجي');
});
it('notifies when selected land use differs from official parcel classification without dropping citations', async () => {
  vi.useFakeTimers();
  const onRetrieve = vi.fn();
  render(<Assistant active selectionId="725:تجاري:مبنى تجاري" landUse="تجاري" projectType="مبنى تجاري" onRetrieve={onRetrieve} onOpen3D={vi.fn()} onSource={vi.fn()} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
  const logText = screen.getByRole('log').textContent ?? '';
  expect(logText).toContain('تجاري');
  expect(logText).toContain('مبنى تجاري');
  expect(logText).toContain('سكني فقط (فلل سكنية)');
  expect(logText).toContain('70%');
});