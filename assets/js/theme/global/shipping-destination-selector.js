import modalFactory, { ModalEvents } from './modal';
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
        this.$postalCode = $('input[name="postalCode"]', this.$form);
        this.$postalCodeField = this.$postalCode.closest('.form-field');
        this.$apply = $('button[type="submit"]', this.$form);
        this.$divider = $('[data-shipping-destination-divider]', this.$form);
        this.$labels = $('[data-shipping-destination-label]');
        this.$menu = $('#menu');

        this.onCountryChange = this.onCountryChange.bind(this);
        this.onPostalCodeInput = this.onPostalCodeInput.bind(this);
        this.onModalOpen = this.onModalOpen.bind(this);
        this.onModalOpened = this.onModalOpened.bind(this);
        this.onMobileTriggerClick = this.onMobileTriggerClick.bind(this);
        this.onSubmit = this.onSubmit.bind(this);

        this.bindEvents();
    }

    bindEvents() {
        this.$countryCode.on('change', this.onCountryChange);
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

    renderSubdivisions(country) {
        const {
            shippingDestinationSubdivisionPlaceholder,
            shippingDestinationSubdivisionNotAvailable,
            shippingDestinationPostalCodeDivider,
            shippingDestinationPostalCodeDividerNoSubdivisions,
        } = this.context;
        const hasSubdivisions = Boolean(country) && country.subdivisions.length > 0;

        this.$subdivisionCode.empty();

        if (country && !hasSubdivisions) {
            this.$subdivisionCode.append(new Option(shippingDestinationSubdivisionNotAvailable, ''));
            this.$divider.text(shippingDestinationPostalCodeDividerNoSubdivisions);
        } else {
            this.$subdivisionCode.append(new Option(shippingDestinationSubdivisionPlaceholder, ''));
            this.$divider.text(shippingDestinationPostalCodeDivider);
        }

        if (hasSubdivisions) {
            country.subdivisions.forEach(subdivision => {
                this.$subdivisionCode.append(new Option(subdivision.name, subdivision.code));
            });
        }

        this.$subdivisionCode.prop('disabled', !hasSubdivisions);
        this.$postalCode.prop('disabled', !country);
        this.$apply.prop('disabled', !country);
    }

    fillForm(shippingDestination) {
        const { countryCode = '', subdivisionCode = '', postalCode = '' } = shippingDestination || {};

        this.$countryCode.val(countryCode);
        this.renderSubdivisions(this.findCountry(countryCode));
        this.$subdivisionCode.val(subdivisionCode);
        this.$postalCode.val(postalCode);
        this.clearPostalCodeError();
    }

    getLabel(country, subdivisionCode) {
        const subdivision = country.subdivisions.find(({ code }) => code === subdivisionCode);

        return subdivision ? `${subdivision.name}, ${country.name}` : country.name;
    }

    showPostalCodeError() {
        this.$postalCodeField.addClass(errorFieldClass);

        if (this.$postalCodeField.find(`.${inlineMessageClass}`).length === 0) {
            $('<span>')
                .addClass(inlineMessageClass)
                .text(this.context.shippingDestinationPostalCodeError)
                .insertAfter(this.$postalCode);
        }

        this.$postalCode.trigger('focus');
    }

    clearPostalCodeError() {
        this.$postalCodeField.removeClass(errorFieldClass);
        this.$postalCodeField.find(`.${inlineMessageClass}`).remove();
    }

    onCountryChange() {
        this.renderSubdivisions(this.findCountry(this.$countryCode.val()));
        this.$postalCode.val('');
        this.clearPostalCodeError();
    }

    onPostalCodeInput() {
        this.clearPostalCodeError();
    }

    onModalOpen() {
        this.fillForm(this.shippingDestination);

        if (this.shouldRequestSelectableShippingDestinations) {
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

        this.shippingDestination = {
            countryCode: country.code,
            subdivisionCode,
            postalCode: this.$postalCode.val().trim(),
        };

        this.$labels.text(this.getLabel(country, subdivisionCode));
        this.modal.close();
    }
}

export default function shippingDestinationSelector(context) {
    if (!$(`#${MODAL_ID}`).length) return;

    return new ShippingDestinationSelector(context);
}
