import $ from 'jquery';
import '../../../theme/global/jquery-migrate';
import shippingDestinationSelector from '../../../theme/global/shipping-destination-selector';
import modalFactory, { ModalEvents } from '../../../theme/global/modal';
import mobileMenuToggleFactory from '../../../theme/global/mobile-menu-toggle';
import foundation from '../../../theme/global/foundation';
import menuFactory from '../../../theme/global/menu';

const context = {
    shippingDestinationSubdivisionPlaceholder: 'Select a state / region',
    shippingDestinationSubdivisionNotAvailable: 'Not available',
    shippingDestinationPostalCodeDivider: 'or enter a postcode',
    shippingDestinationPostalCodeDividerNoSubdivisions: 'enter a postcode',
    shippingDestinationPostalCodeError: 'We do not ship to this destination.',
};

const selectableShippingDestinations = [
    { country: { code: 'US', name: 'United States', subdivisions: [{ code: 'CA', name: 'California' }, { code: 'NY', name: 'New York' }] } },
    { country: { code: 'GB', name: 'United Kingdom', subdivisions: [] } },
    { country: { code: 'AT', name: 'Austria <b>', subdivisions: [] } },
];

const html = `
    <div class="test-root">
        <header class="header">
            <nav class="navUser">
                <ul class="navUser-section">
                    <li class="navUser-item">
                        <a class="navUser-action navUser-action--channelSelector" href="#"
                           data-reveal-id="modal-shipping-destination" aria-controls="modal-shipping-destination">
                            <span data-shipping-destination-label>Choose shipping destination</span>
                        </a>
                    </li>
                </ul>
            </nav>
            <a href="#" data-mobile-menu-toggle="menu">Menu</a>
            <nav id="menu" data-menu>
                <ul class="navPages-list navPages-list--user">
                    <li class="navPages-item">
                        <a class="navPages-action" href="#"
                           data-reveal-id="modal-shipping-destination" aria-controls="modal-shipping-destination">
                            <span data-shipping-destination-label>Choose shipping destination</span>
                        </a>
                    </li>
                </ul>
            </nav>
        </header>
        <div id="modal-shipping-destination" class="modal modal--small" data-reveal>
            <div class="modal-header">
                <h2 class="modal-header-title">Choose your shipping destination</h2>
                <button class="modal-close" type="button">&#215;</button>
            </div>
            <div class="modal-body">
                <p>Delivery options and prices may vary for different locations.</p>
                <form class="form" data-shipping-destination-form>
                    <div class="form-row form-row--half">
                        <div class="form-field">
                            <label class="form-label" for="shipping-destination-country-code">Choose your country</label>
                            <select class="form-select" id="shipping-destination-country-code" name="countryCode">
                                <option value="">Select a country</option>
                            </select>
                        </div>
                        <div class="form-field">
                            <label class="form-label" for="shipping-destination-subdivision-code">State / region</label>
                            <select class="form-select" id="shipping-destination-subdivision-code" name="subdivisionCode" disabled>
                                <option value="">Select a state / region</option>
                            </select>
                        </div>
                    </div>
                    <hr>
                    <p class="u-textAlignCenter" data-shipping-destination-divider>or enter a postcode</p>
                    <div class="form-field">
                        <label class="form-label" for="shipping-destination-postal-code">Enter a postcode</label>
                        <input class="form-input" type="text" id="shipping-destination-postal-code" name="postalCode" disabled>
                    </div>
                    <div class="alertBox alertBox--info" role="status">
                        <p class="alertBox-column alertBox-message">
                            <span>State or region and postcode are optional.</span>
                        </p>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="button button--primary" disabled>Apply</button>
                    </div>
                </form>
            </div>
        </div>
    </div>
`;

describe('ShippingDestinationSelector', () => {
    let $root;
    let selector;
    let $country;
    let $subdivision;
    let $postalCode;
    let $apply;

    const $labels = () => $('[data-shipping-destination-label]');
    const labelTexts = () => $labels().map((i, el) => $(el).text()).toArray();
    const optionTexts = $select => $select.find('option').map((i, el) => $(el).text()).toArray();
    const optionValues = $select => $select.find('option').map((i, el) => $(el).val()).toArray();
    const chooseCountry = code => $country.val(code).trigger('change');
    const submit = () => $('[data-shipping-destination-form]').trigger('submit');
    const optionalText = () => $('.alertBox--info .alertBox-message').text().trim();

    function init(list = selectableShippingDestinations) {
        selector = shippingDestinationSelector(context, list);
        $country = $('select[name="countryCode"]');
        $subdivision = $('select[name="subdivisionCode"]');
        $postalCode = $('input[name="postalCode"]');
        $apply = $('[data-shipping-destination-form] button[type="submit"]');
    }

    beforeEach(() => {
        $root = $(html).appendTo(document.body);
    });

    afterEach(() => {
        $root.remove();
        $('#modal-shipping-destination, .modal-background').remove();
        $('body').removeClass();
        window.Foundation.libs.reveal.locked = false;
    });

    it('does not start without the modal in the page', () => {
        $('#modal-shipping-destination').remove();

        expect(shippingDestinationSelector(context)).toBeUndefined();
    });

    it('shows "Choose shipping destination" in the header and the mobile menu before Apply', () => {
        init();

        expect(labelTexts()).toEqual(['Choose shipping destination', 'Choose shipping destination']);
        expect(selector.shippingDestination).toBeNull();
    });

    it('does not open the modal on init', () => {
        const onOpen = jasmine.createSpy('open');
        foundation($(document));
        $('#modal-shipping-destination').on(ModalEvents.open, onOpen);
        menuFactory();
        mobileMenuToggleFactory();
        init();

        expect(onOpen).not.toHaveBeenCalled();
        expect($('body').hasClass('has-activeModal')).toBe(false);
    });

    it('with an empty list shows only the country placeholder and keeps Apply disabled', () => {
        init([]);

        expect(optionTexts($country)).toEqual(['Select a country']);
        expect($apply.prop('disabled')).toBe(true);
        expect($subdivision.prop('disabled')).toBe(true);
        expect($postalCode.prop('disabled')).toBe(true);
    });

    it('renders countries sorted by name with code values', () => {
        init();

        expect(optionValues($country)).toEqual(['', 'AT', 'GB', 'US']);

        const $austria = $country.find('option[value="AT"]');

        expect($austria.text()).toBe('Austria <b>');
        expect($austria.find('b').length).toBe(0);
    });

    it('fills the state select from subdivisions of the selected country', () => {
        init();
        chooseCountry('US');

        expect(optionTexts($subdivision)).toEqual(['Select a state / region', 'California', 'New York']);
        expect(optionValues($subdivision)).toEqual(['', 'CA', 'NY']);
        expect($subdivision.prop('disabled')).toBe(false);
        expect($postalCode.prop('disabled')).toBe(false);
        expect($apply.prop('disabled')).toBe(false);
        expect($('[data-shipping-destination-divider]').text()).toBe('or enter a postcode');
    });

    it('shows "Not available" for a country with no subdivisions', () => {
        init();
        chooseCountry('GB');

        expect(optionTexts($subdivision)).toEqual(['Not available']);
        expect($subdivision.prop('disabled')).toBe(true);
        expect($postalCode.prop('disabled')).toBe(false);
        expect($('[data-shipping-destination-divider]').text()).toBe('enter a postcode');
    });

    it('clears the state, the postcode and the error when the country changes', () => {
        init();
        chooseCountry('US');
        $subdivision.val('CA');
        $postalCode.val('SW1A');
        selector.showPostalCodeError();
        chooseCountry('GB');

        expect($subdivision.val()).toBe('');
        expect($postalCode.val()).toBe('');
        expect($('.form-field--error').length).toBe(0);
        expect($('.form-inlineMessage').length).toBe(0);
    });

    it('keeps Apply disabled without a country', () => {
        init();
        chooseCountry('US');
        chooseCountry('');

        expect($apply.prop('disabled')).toBe(true);
    });

    it('does nothing on submit without a country', () => {
        init();
        const modal = modalFactory('#modal-shipping-destination')[0];
        spyOn(modal, 'close');
        submit();

        expect(selector.shippingDestination).toBeNull();
        expect(modal.close).not.toHaveBeenCalled();
    });

    it('applies the country only and closes the modal', () => {
        init();
        const modal = modalFactory('#modal-shipping-destination')[0];
        spyOn(modal, 'close');
        chooseCountry('GB');
        submit();

        expect(labelTexts()).toEqual(['United Kingdom', 'United Kingdom']);
        expect(selector.shippingDestination).toEqual({ countryCode: 'GB', subdivisionCode: '', postalCode: '' });
        expect(modal.close).toHaveBeenCalledTimes(1);
    });

    it('shows a country name with HTML characters as text in the labels', () => {
        init();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        chooseCountry('AT');
        submit();

        expect(labelTexts()).toEqual(['Austria <b>', 'Austria <b>']);
        expect($labels().find('b').length).toBe(0);
    });

    it('applies the subdivision and the trimmed postcode', () => {
        init();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        chooseCountry('US');
        $subdivision.val('CA');
        $postalCode.val('  10001 ');
        submit();

        expect(labelTexts()).toEqual(['California, United States', 'California, United States']);
        expect(selector.shippingDestination).toEqual({ countryCode: 'US', subdivisionCode: 'CA', postalCode: '10001' });
    });

    it('a postcode with spaces only applies an empty postcode', () => {
        init();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        chooseCountry('GB');
        $postalCode.val('   ');
        submit();

        expect(selector.shippingDestination.postalCode).toBe('');
        expect(labelTexts()).toEqual(['United Kingdom', 'United Kingdom']);
    });

    it('does not write to storage or cookies on Apply', () => {
        init();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        spyOn(Storage.prototype, 'setItem');
        const cookie = document.cookie;
        chooseCountry('GB');
        submit();

        expect(Storage.prototype.setItem).not.toHaveBeenCalled();
        expect(document.cookie).toBe(cookie);
    });

    it('refills the form with the applied choice when the modal opens again', () => {
        init();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        chooseCountry('US');
        $subdivision.val('CA');
        $postalCode.val('10001');
        submit();
        chooseCountry('GB');
        $('#modal-shipping-destination').trigger(ModalEvents.open);

        expect($country.val()).toBe('US');
        expect($subdivision.val()).toBe('CA');
        expect($postalCode.val()).toBe('10001');
    });

    it('resets the form when the modal opens with no applied choice', () => {
        init();
        chooseCountry('US');
        $('#modal-shipping-destination').trigger(ModalEvents.open);

        expect($country.val()).toBe('');
        expect($subdivision.prop('disabled')).toBe(true);
        expect($apply.prop('disabled')).toBe(true);
    });

    it('focuses the country select when the modal is opened', () => {
        init();
        $('#modal-shipping-destination').trigger(ModalEvents.opened);

        expect(document.activeElement).toBe($country[0]);
    });

    it('shows the postcode error once and clears it on input', () => {
        init();
        chooseCountry('GB');
        selector.showPostalCodeError();
        selector.showPostalCodeError();

        const $field = $postalCode.closest('.form-field');

        expect($field.hasClass('form-field--error')).toBe(true);
        expect($field.find('.form-inlineMessage').length).toBe(1);
        expect($field.find('.form-inlineMessage').text()).toBe('We do not ship to this destination.');
        expect(document.activeElement).toBe($postalCode[0]);

        $postalCode.trigger('input');

        expect($field.hasClass('form-field--error')).toBe(false);
        expect($field.find('.form-inlineMessage').length).toBe(0);
    });

    it('keeps the optional text visible', () => {
        init();

        expect(optionalText()).toBe('State or region and postcode are optional.');

        chooseCountry('US');

        expect(optionalText()).toBe('State or region and postcode are optional.');

        chooseCountry('GB');

        expect(optionalText()).toBe('State or region and postcode are optional.');

        selector.showPostalCodeError();

        expect(optionalText()).toBe('State or region and postcode are optional.');
    });

    describe('with Foundation and the menu', () => {
        let onOpen;

        function click($trigger) {
            const event = new window.MouseEvent('click', { bubbles: true, cancelable: true });
            $trigger[0].dispatchEvent(event);

            return event;
        }

        beforeEach(() => {
            foundation($(document));
            menuFactory();
            mobileMenuToggleFactory();
            init();
            onOpen = jasmine.createSpy('open');
            $('#modal-shipping-destination').on(ModalEvents.open, onOpen);
        });

        it('opens the modal from the mobile entry and hides the mobile menu', () => {
            const mobileMenu = mobileMenuToggleFactory();
            spyOn(mobileMenu, 'hide').and.callThrough();
            const event = click($('#menu a[data-reveal-id="modal-shipping-destination"]'));

            expect(onOpen).toHaveBeenCalledTimes(1);
            expect(event.defaultPrevented).toBe(true);
            expect(mobileMenu.hide).toHaveBeenCalled();
        });

        it('opens the modal from the header link', () => {
            const event = click($('.navUser a[data-reveal-id="modal-shipping-destination"]'));

            expect(onOpen).toHaveBeenCalledTimes(1);
            expect(event.defaultPrevented).toBe(true);
        });

        it('moves the focus from the mobile toggle to the country select and back', done => {
            const $toggle = $('[data-mobile-menu-toggle="menu"]');
            const $trigger = $('#menu a[data-reveal-id="modal-shipping-destination"]');
            const $modal = $('#modal-shipping-destination');
            const modal = modalFactory('#modal-shipping-destination')[0];

            $modal.one(ModalEvents.opened, () => {
                expect(modal.$preModalFocusedEl[0]).toBe($toggle[0]);
                expect(document.activeElement).toBe($country[0]);

                $modal.one(ModalEvents.closed, () => {
                    expect(document.activeElement).toBe($toggle[0]);
                    done();
                });

                modal.close();
            });

            $toggle[0].focus();
            click($toggle);

            expect(mobileMenuToggleFactory().isOpen).toBe(true);

            $trigger[0].focus();
            click($trigger);

            expect(mobileMenuToggleFactory().isOpen).toBe(false);
        });
    });
});
