import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastContainerComponent } from './toast-container.component';
import { ToastService } from '../../core/services/toast.service';

describe('ToastContainerComponent', () => {
  let component: ToastContainerComponent;
  let fixture: ComponentFixture<ToastContainerComponent>;
  let toastService: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToastContainerComponent],
    }).compileComponents();

    toastService = TestBed.inject(ToastService);
    fixture = TestBed.createComponent(ToastContainerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    toastService.clear();
  });

  it('should not render container when there are no active toasts', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="toast-container"]')).toBeNull();
  });

  it('should render all 4 toast types in bottom-right container with accessible ARIA live regions', () => {
    toastService.success('Theme updated', 'Success');
    toastService.error('Failed to save', 'Error');
    toastService.warning('Unsaved changes', 'Warning');
    toastService.info('Display updated', 'Info');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const container = compiled.querySelector('[data-testid="toast-container"]') as HTMLElement;
    expect(container).not.toBeNull();
    expect(container.classList.contains('fixed')).toBe(true);
    expect(container.classList.contains('bottom-5')).toBe(true);
    expect(container.classList.contains('right-5')).toBe(true);
    expect(container.classList.contains('flex-col')).toBe(true);

    const successToast = compiled.querySelector('[data-testid="toast-success"]') as HTMLElement;
    const errorToast = compiled.querySelector('[data-testid="toast-error"]') as HTMLElement;
    const warningToast = compiled.querySelector('[data-testid="toast-warning"]') as HTMLElement;
    const infoToast = compiled.querySelector('[data-testid="toast-info"]') as HTMLElement;

    expect(successToast.getAttribute('role')).toBe('status');
    expect(successToast.getAttribute('aria-live')).toBe('polite');
    expect(errorToast.getAttribute('role')).toBe('alert');
    expect(errorToast.getAttribute('aria-live')).toBe('assertive');
    expect(warningToast.getAttribute('role')).toBe('status');
    expect(infoToast.getAttribute('role')).toBe('status');
  });

  it('should dismiss a toast when its close button is clicked', () => {
    toastService.info('Dismissible message');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const closeBtn = compiled.querySelector('[data-testid="toast-close-btn"]') as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();

    closeBtn.click();
    fixture.detectChanges();

    expect(toastService.toasts().length).toBe(0);
    expect(compiled.querySelector('[data-testid="toast-container"]')).toBeNull();
  });

  it('should dismiss the latest toast when Escape key is pressed', () => {
    toastService.info('First message');
    toastService.warning('Second message');
    fixture.detectChanges();

    component.onEscape();
    fixture.detectChanges();

    expect(toastService.toasts().length).toBe(1);
    expect(toastService.toasts()[0].message).toBe('First message');
  });

  it('should not dismiss toasts on Escape when a modal dialog or menu is open', () => {
    toastService.info('Persistent notice');
    fixture.detectChanges();

    const modal = document.createElement('div');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    document.body.appendChild(modal);

    try {
      component.onEscape();
      fixture.detectChanges();
      expect(toastService.toasts().length).toBe(1);
    } finally {
      modal.remove();
    }
  });
});
