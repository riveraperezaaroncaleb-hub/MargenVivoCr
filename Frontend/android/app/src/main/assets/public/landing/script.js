(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = document.querySelector('.site-header');
  const navToggle = document.getElementById('nav-toggle');
  const primaryNav = document.getElementById('primary-nav');
  let menuOpen = false;

  function setMenu(open) {
    if (!header || !navToggle) {
      return;
    }
    menuOpen = open;
    header.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute(
      'aria-label',
      open ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'
    );
  }

  if (navToggle) {
    navToggle.addEventListener('click', () => setMenu(!menuOpen));
  }

  if (primaryNav) {
    primaryNav.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        setMenu(false);
      }
    });
  }

  document.addEventListener('click', (event) => {
    if (menuOpen && header && !header.contains(event.target)) {
      setMenu(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuOpen) {
      setMenu(false);
      navToggle.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (menuOpen && window.innerWidth > 960) {
      setMenu(false);
    }
  });

  const tabs = Array.from(document.querySelectorAll('.module-tab'));
  const panels = Array.from(document.querySelectorAll('.module-panel'));

  function activateTab(tab) {
    tabs.forEach((item) => {
      const selected = item === tab;
      item.classList.toggle('is-active', selected);
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
    });

    panels.forEach((panel) => {
      panel.hidden = panel.dataset.panel !== tab.dataset.tab;
    });
  }

  if (tabs.length > 0) {
    const initialTab = tabs.find((tab) => tab.classList.contains('is-active')) || tabs[0];
    activateTab(initialTab);

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => activateTab(tab));

      tab.addEventListener('keydown', (event) => {
        const currentIndex = tabs.indexOf(tab);
        let nextIndex = null;

        if (event.key === 'ArrowRight') {
          nextIndex = (currentIndex + 1) % tabs.length;
        } else if (event.key === 'ArrowLeft') {
          nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
        } else if (event.key === 'Home') {
          nextIndex = 0;
        } else if (event.key === 'End') {
          nextIndex = tabs.length - 1;
        }

        if (nextIndex === null) {
          return;
        }

        event.preventDefault();
        const nextTab = tabs[nextIndex];
        activateTab(nextTab);
        nextTab.focus();
      });
    });
  }

  const planSelect = document.getElementById('plan');

  document.querySelectorAll('[data-select-plan]').forEach((button) => {
    button.addEventListener('click', () => {
      if (planSelect && button.dataset.selectPlan) {
        planSelect.value = button.dataset.selectPlan;
        planSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }

      const target = document.getElementById('prueba');
      if (target) {
        target.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }

      if (window.matchMedia('(min-width: 768px)').matches) {
        window.setTimeout(
          () => document.getElementById('nombre')?.focus({ preventScroll: true }),
          prefersReducedMotion ? 0 : 450
        );
      }
    });
  });

  const CONSENT_KEY = 'margenvivo.landing.consent.v1';
  const consentBanner = document.getElementById('consent-banner');

  if (consentBanner) {
    let storedConsent = null;

    try {
      storedConsent = window.localStorage.getItem(CONSENT_KEY);
    } catch {
      /* Almacenamiento no disponible: se muestra el aviso igualmente. */
    }

    if (storedConsent) {
      consentBanner.hidden = true;
    }

    consentBanner.querySelectorAll('[data-consent]').forEach((button) => {
      button.addEventListener('click', () => {
        try {
          window.localStorage.setItem(CONSENT_KEY, button.dataset.consent || 'aceptar');
        } catch {
          /* Almacenamiento no disponible: se aplica solo a esta sesión. */
        }

        consentBanner.hidden = true;

        const main = document.getElementById('contenido-principal');
        if (main) {
          main.setAttribute('tabindex', '-1');
          main.focus({ preventScroll: true });
          main.addEventListener('blur', () => main.removeAttribute('tabindex'), {
            once: true,
          });
        }
      });
    });
  }

  const form = document.getElementById('demo-form');

  if (form) {
    const status = document.getElementById('form-status');
    const submitButton = form.querySelector('button[type="submit"]');
    const getField = (name) => form.elements.namedItem(name);

    const validators = {
      nombre: (field) =>
        field.value.trim().length >= 3
          ? ''
          : 'Escribe tu nombre completo (mínimo 3 caracteres).',
      correo: (field) =>
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(field.value.trim())
          ? ''
          : 'Escribe un correo válido, por ejemplo ana@tuempresa.cr.',
      empresa: (field) =>
        field.value.trim().length >= 2 ? '' : 'Escribe el nombre de la empresa.',
      rubro: (field) => (field.value ? '' : 'Selecciona el rubro de tu negocio.'),
      acepto: (field) =>
        field.checked ? '' : 'Debes aceptar la política de privacidad para continuar.',
    };

    function setFieldError(name, message) {
      const field = getField(name);
      const error = form.querySelector(`[data-error-for="${name}"]`);
      const wrapper = field && field.closest ? field.closest('.field, .check-field') : null;

      if (error) {
        error.textContent = message;
      }

      if (wrapper) {
        wrapper.classList.toggle('has-error', Boolean(message));
      }

      if (field) {
        if (message) {
          field.setAttribute('aria-invalid', 'true');
        } else {
          field.removeAttribute('aria-invalid');
        }
      }
    }

    function validateField(name) {
      const field = getField(name);
      if (!field || !validators[name]) {
        return '';
      }
      return validators[name](field);
    }

    function clearStatus() {
      if (status) {
        status.textContent = '';
        status.className = 'form-status';
      }
    }

    function clearErrors() {
      Object.keys(validators).forEach((name) => setFieldError(name, ''));
    }

    ['input', 'change'].forEach((eventName) => {
      form.addEventListener(eventName, (event) => {
        const name = event.target.name;
        if (validators[name]) {
          setFieldError(name, validateField(name));
          clearStatus();
        }
      });
    });

    form.addEventListener(
      'blur',
      (event) => {
        const name = event.target.name;
        if (validators[name]) {
          setFieldError(name, validateField(name));
        }
      },
      true
    );

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      clearStatus();

      let firstInvalid = null;

      Object.keys(validators).forEach((name) => {
        const message = validateField(name);
        setFieldError(name, message);
        if (message && !firstInvalid) {
          firstInvalid = getField(name);
        }
      });

      if (firstInvalid) {
        if (status) {
          status.textContent = 'Revisa los campos marcados para continuar.';
          status.className = 'form-status is-error';
        }
        firstInvalid.focus();
        return;
      }

      const emailField = getField('correo');
      const email = emailField ? emailField.value.trim() : '';

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Enviando…';
      }
      form.setAttribute('aria-busy', 'true');

      window.setTimeout(
        () => {
          form.removeAttribute('aria-busy');

          if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = 'Solicitar acceso a la prueba';
          }

          if (status) {
            status.textContent = `Solicitud enviada. Te escribiremos a ${email} en un día hábil.`;
            status.className = 'form-status is-success';
          }

          form.reset();
          clearErrors();
        },
        prefersReducedMotion ? 0 : 650
      );
    });
  }

  const year = document.getElementById('year');
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }
})();
