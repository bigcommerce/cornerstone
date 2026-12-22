import utils from '@bigcommerce/stencil-utils';
import modalFactory, { ModalEvents, showAlertModal } from './modal';
import mobileMenuToggleFactory from './mobile-menu-toggle';

const MODAL_ID = 'modal-shipping-destination';
const errorFieldClass = 'form-field--error';
const inlineMessageClass = 'form-inlineMessage';

const selectableShippingDestinationsQuery = `
    query SelectableShippingDestinations {
        site {
            settings {
                selectableShippingDestinations {
                    country { code name subdivisions { code name } }
                }
            }
        }
    }
`;

function getSelectableShippingDestinations(token) {
    return fetch('/graphql', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ query: selectableShippingDestinationsQuery }),
    });
}

const shippingDestinationQuery = `
    query ShippingDestination($shippingDestination: ShopperShippingDestinationInput!)
    @shopperPreferences(shippingDestination: $shippingDestination) {
        shopperPreferences {
            shippingDestination {
                resolved { countryCode subdivisionCode postalCode }
            }
        }
    }
`;

function getShippingDestination(shippingDestination, token) {
    return fetch('/graphql', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
            query: shippingDestinationQuery,
            variables: { shippingDestination },
        }),
    });
}

export class ShippingDestinationSelector {
    constructor(context) {
        this.context = context;
        this.selectableShippingDestinations = [];
        this.shouldRequestSelectableShippingDestinations = true;
        this.shippingDestination = null;

        this.$modal = $(`#${MODAL_ID}`);
        [this.modal] = modalFactory(`#${MODAL_ID}`);
        this.$form = $('[data-shipping-destination-form]', this.$modal);
        this.$countryCode = $('select[name="countryCode"]', this.$form);
        this.$subdivisionCode = $('select[name="subdivisionCode"]', this.$form);
        this.$subdivisionField = this.$subdivisionCode.closest('.form-field');
        this.$postalCode = $('input[name="postalCode"]', this.$form);
        this.$postalCodeField = this.$postalCode.closest('.form-field');
        this.$apply = $('button[type="submit"]', this.$form);
        this.$divider = $('[data-shipping-destination-divider]', this.$form);
        this.$hr = this.$divider.prev('hr');
        this.$optional = $('[data-shipping-destination-optional]', this.$form);
        this.$labels = $('[data-shipping-destination-label]');
        this.$menu = $('#menu');

        this.onCountryChange = this.onCountryChange.bind(this);
        this.onSubdivisionChange = this.onSubdivisionChange.bind(this);
        this.onPostalCodeInput = this.onPostalCodeInput.bind(this);
        this.onModalOpen = this.onModalOpen.bind(this);
        this.onModalOpened = this.onModalOpened.bind(this);
        this.onMobileTriggerClick = this.onMobileTriggerClick.bind(this);
        this.onSubmit = this.onSubmit.bind(this);

        this.bindEvents();
    }

    bindEvents() {
        this.$countryCode.on('change', this.onCountryChange);
        this.$subdivisionCode.on('change', this.onSubdivisionChange);
        this.$postalCode.on('input', this.onPostalCodeInput);
        this.$modal.on(ModalEvents.open, this.onModalOpen);
        this.$modal.on(ModalEvents.opened, this.onModalOpened);
        this.$menu.on('click', `[data-reveal-id="${MODAL_ID}"]`, this.onMobileTriggerClick);
        this.$form.on('submit', this.onSubmit);
    }

    findCountry(countryCode) {
        const destination = this.selectableShippingDestinations
            .find(({ country }) => country.code === countryCode);

        return destination ? destination.country : null;
    }

    setSelectableShippingDestinations(selectableShippingDestinations) {
        this.selectableShippingDestinations = [...selectableShippingDestinations]
            .sort((a, b) => a.country.name.localeCompare(b.country.name));
        this.renderCountries();
        this.fillForm(this.shippingDestination);
    }

    requestSelectableShippingDestinations() {
        this.modal.pending = true;

        getSelectableShippingDestinations(this.context.gqlToken)
            .then(response => response.json())
            .catch(() => null)
            .then(result => {
                const selectableShippingDestinations = result?.data?.site?.settings?.selectableShippingDestinations;

                if (selectableShippingDestinations?.length) {
                    this.setSelectableShippingDestinations(selectableShippingDestinations);
                    this.shouldRequestSelectableShippingDestinations = false;
                }

                this.modal.pending = false;
                this.$modal.trigger(ModalEvents.loaded);

                if (this.$modal.hasClass('open')) this.$countryCode.trigger('focus');
            });
    }

    renderCountries() {
        this.$countryCode.find('option').slice(1).remove();
        this.selectableShippingDestinations.forEach(({ country }) => {
            this.$countryCode.append(new Option(country.name, country.code));
        });
    }

    renderSubdivisions(country, subdivisionCode) {
        const {
            shippingDestinationSubdivisionPlaceholder,
            shippingDestinationPostalCodeDivider,
            shippingDestinationPostalCodeDividerNoSubdivisions,
        } = this.context;
        const subdivisions = country ? country.subdivisions : [];

        this.$subdivisionCode.empty();
        this.$subdivisionCode.append(new Option(shippingDestinationSubdivisionPlaceholder, ''));
        subdivisions.forEach(subdivision => {
            this.$subdivisionCode.append(new Option(subdivision.name, subdivision.code));
        });

        if (subdivisionCode !== undefined) {
            this.$subdivisionCode.val(subdivisionCode);
        } else if (subdivisions.length === 1) {
            this.$subdivisionCode.val(subdivisions[0].code);
        }

        if (subdivisions.length > 0) {
            this.$subdivisionField.show();
            this.$divider.text(shippingDestinationPostalCodeDivider);
        } else {
            this.$subdivisionField.hide();
            this.$divider.text(shippingDestinationPostalCodeDividerNoSubdivisions);
        }

        this.renderOptional(subdivisions.length > 0);
        this.$subdivisionCode.prop('disabled', subdivisions.length === 0);
        this.$postalCode.prop('disabled', !country);
        this.$apply.prop('disabled', !country);
        this.onSubdivisionChange();
    }

    renderPostalCode(country) {
        utils.api.country.getByName(country.name, { baseUrl: this.context.secureBaseUrl }, (err, response) => {
            if (err) {
                showAlertModal(this.context.state_error);
                return;
            }

            const requiresZip = response.data.requiresPostalCodes !== undefined
                ? response.data.requiresPostalCodes
                : true;

            if (requiresZip) {
                this.$hr.show();
                this.$divider.show();
                this.$postalCodeField.show();
                this.renderOptional(true);
            } else {
                this.hidePostalCode();
                this.$postalCode.val('');
            }
        });
    }

    renderOptional(isShown) {
        if (isShown) {
            this.$optional.show();
        } else {
            this.$optional.hide();
        }
    }

    hidePostalCode() {
        this.$hr.hide();
        this.$divider.hide();
        this.$postalCodeField.hide();
    }

    fillForm(shippingDestination) {
        const { selectableShippingDestinations } = this;
        const { countryCode = '', subdivisionCode = '', postalCode = '' } = shippingDestination || {};
        const onlyCountryCode = selectableShippingDestinations.length === 1
            ? selectableShippingDestinations[0].country.code
            : '';

        this.$countryCode.val(shippingDestination ? countryCode : onlyCountryCode);
        this.$postalCode.val(postalCode);
        this.renderSubdivisions(
            this.findCountry(this.$countryCode.val()),
            shippingDestination ? subdivisionCode : undefined,
        );

        this.clearFieldError(this.$countryCode);
        this.clearFieldError(this.$postalCode);
    }

    getLabel(country, subdivisionCode) {
        const subdivision = country.subdivisions.find(({ code }) => code === subdivisionCode);

        return subdivision ? `${subdivision.name}, ${country.name}` : country.name;
    }

    showFieldError($input) {
        const $field = $input.closest('.form-field');

        $field.addClass(errorFieldClass);

        if ($field.find(`.${inlineMessageClass}`).length === 0) {
            $('<span>')
                .addClass(inlineMessageClass)
                .text(this.context.shippingDestinationPostalCodeError)
                .insertAfter($input);

            const msgSpanId = `${$input.attr('name')}-msg`;

            $input.siblings('span').attr('id', msgSpanId);
            $input.attr('aria-describedby', msgSpanId);
        }

        $input.trigger('focus');
    }

    clearFieldError($input) {
        const $field = $input.closest('.form-field');

        $field.removeClass(errorFieldClass);
        $field.find(`.${inlineMessageClass}`).remove();
    }

    onCountryChange() {
        this.renderSubdivisions(this.findCountry(this.$countryCode.val()));
        this.$postalCode.val('');
        this.clearFieldError(this.$countryCode);
        this.clearFieldError(this.$postalCode);
    }

    onSubdivisionChange() {
        const country = this.findCountry(this.$countryCode.val());

        if (country && (country.subdivisions.length === 0 || this.$subdivisionCode.val())) {
            this.renderPostalCode(country);
        } else {
            this.hidePostalCode();
            this.$postalCode.val('');
        }
    }

    onPostalCodeInput() {
        this.clearFieldError(this.$postalCode);
    }

    onModalOpen() {
        this.fillForm(this.shippingDestination);

        if (this.shouldRequestSelectableShippingDestinations) {
            this.modal.$preModalFocusedEl = $(document.activeElement);
            this.requestSelectableShippingDestinations();
        }
    }

    onModalOpened() {
        this.$countryCode.trigger('focus');
    }

    onMobileTriggerClick(event) {
        // Menu stops the click propagation inside #menu, so Foundation Reveal does not get this click.
        event.preventDefault();
        mobileMenuToggleFactory().hide();
        this.$modal.foundation('reveal', 'open');
    }

    onSubmit(event) {
        event.preventDefault();

        const country = this.findCountry(this.$countryCode.val());

        if (!country) return;

        const subdivisionCode = this.$subdivisionCode.val() || '';
        const shippingDestination = {
            countryCode: country.code,
            subdivisionCode,
            postalCode: this.$postalCode.val().trim(),
        };

        this.$apply.prop('disabled', true);
        this.modal.pending = true;

        getShippingDestination(shippingDestination, this.context.gqlToken)
            .then(response => response.json())
            .catch(() => null)
            .then(result => {
                this.$apply.prop('disabled', false);
                this.modal.pending = false;

                if (!result?.data) {
                    showAlertModal(this.context.genericError, { $preModalFocusedEl: this.modal.$preModalFocusedEl });
                    return;
                }

                const { shopperPreferences } = result.data;
                const resolved = shopperPreferences.shippingDestination && shopperPreferences.shippingDestination.resolved;

                if (!resolved || resolved.countryCode !== shippingDestination.countryCode) {
                    this.shouldRequestSelectableShippingDestinations = true;
                    this.showFieldError(this.$countryCode);
                    return;
                }

                if (shippingDestination.postalCode !== '' && !resolved.postalCode) {
                    this.showFieldError(this.$postalCode);
                    return;
                }

                this.shippingDestination = shippingDestination;
                this.$labels.text(this.getLabel(country, subdivisionCode));
                this.modal.close();
            });
    }
}

export default function shippingDestinationSelector(context) {
    if (!$(`#${MODAL_ID}`).length) return;

    return new ShippingDestinationSelector(context);
}
