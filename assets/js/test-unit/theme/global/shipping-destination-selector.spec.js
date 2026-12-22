import $ from 'jquery';
import utils from '@bigcommerce/stencil-utils';
import '../../../theme/global/jquery-migrate';
import shippingDestinationSelector from '../../../theme/global/shipping-destination-selector';
import modalFactory, { ModalEvents, alertModal } from '../../../theme/global/modal';
import mobileMenuToggleFactory from '../../../theme/global/mobile-menu-toggle';
import foundation from '../../../theme/global/foundation';
import menuFactory from '../../../theme/global/menu';

const context = {
    gqlToken: 'gql-token',
    genericError: 'An error has happened. Please reload the page.',
    secureBaseUrl: 'https://store.example.com',
    state_error: 'There was a problem retrieving states/provinces',
    shippingDestinationSubdivisionPlaceholder: 'Select a state / region',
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
                    <div class="alertBox alertBox--info" role="status" data-shipping-destination-optional>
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
        <div id="alert-modal" class="modal modal--alert" data-reveal>
            <div class="modal-content"></div>
            <div class="loadingOverlay"></div>
        </div>
    </div>
`;

const flushPromises = () => new Promise(resolve => { setTimeout(resolve); });

const listBody = list => ({ data: { site: { settings: { selectableShippingDestinations: list } } } });

const resolvedBody = resolved => ({ data: { shopperPreferences: { shippingDestination: { resolved } } } });

const echoResolved = ({ countryCode, subdivisionCode, postalCode }) => resolvedBody({
    countryCode,
    subdivisionCode: subdivisionCode || null,
    postalCode: postalCode || null,
});

function mockFetch(body) {
    global.fetch = jest.fn(() => Promise.resolve({ json: () => Promise.resolve(body) }));
}

function mockGraphql({ list = selectableShippingDestinations, apply = echoResolved } = {}) {
    global.fetch = jest.fn((url, config) => {
        const { query, variables } = JSON.parse(config.body);
        const body = query.includes('selectableShippingDestinations')
            ? listBody(list)
            : apply(variables.shippingDestination);

        return Promise.resolve({ json: () => Promise.resolve(body) });
    });
}

const fetchQueries = () => global.fetch.mock.calls.map(([, config]) => JSON.parse(config.body).query);
const listRequestCount = () => fetchQueries().filter(query => query.includes('selectableShippingDestinations')).length;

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
    const submit = async () => {
        $('[data-shipping-destination-form]').trigger('submit');
        await flushPromises();
    };
    const optionalText = () => $('.alertBox--info .alertBox-message').text().trim();
    const isHidden = $element => $element.css('display') === 'none';
    const $optional = () => $('[data-shipping-destination-optional]');
    const $subdivisionField = () => $subdivision.closest('.form-field');
    const $postalCodeField = () => $postalCode.closest('.form-field');
    const $divider = () => $('[data-shipping-destination-divider]');
    const $hr = () => $('[data-shipping-destination-form] hr');

    function mockGetByName(data) {
        return jest.spyOn(utils.api.country, 'getByName')
            .mockImplementation((name, options, callback) => callback(null, { data }));
    }

    function init(list = selectableShippingDestinations) {
        mockGraphql({ list });
        selector = shippingDestinationSelector(context);
        $country = $('select[name="countryCode"]');
        $subdivision = $('select[name="subdivisionCode"]');
        $postalCode = $('input[name="postalCode"]');
        $apply = $('[data-shipping-destination-form] button[type="submit"]');
    }

    async function open() {
        $('#modal-shipping-destination').trigger(ModalEvents.open);
        await flushPromises();
    }

    beforeEach(() => {
        $root = $(html).appendTo(document.body);
        mockGetByName({ requiresPostalCodes: true });
    });

    afterEach(() => {
        $root.remove();
        $('#modal-shipping-destination, .modal-background').remove();
        $('body').removeClass();
        window.Foundation.libs.reveal.locked = false;
        delete global.fetch;
        jest.restoreAllMocks();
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

    it('with an empty list shows only the country placeholder and keeps Apply disabled', async () => {
        init([]);
        await open();

        expect(optionTexts($country)).toEqual(['Select a country']);
        expect($apply.prop('disabled')).toBe(true);
        expect($subdivision.prop('disabled')).toBe(true);
        expect($postalCode.prop('disabled')).toBe(true);
    });

    it('renders countries sorted by name with code values', async () => {
        init();
        await open();

        expect(optionValues($country)).toEqual(['', 'AT', 'GB', 'US']);

        const $austria = $country.find('option[value="AT"]');

        expect($austria.text()).toBe('Austria <b>');
        expect($austria.find('b').length).toBe(0);
    });

    it('requests the list with the token on the first open', async () => {
        init();
        await open();

        expect(global.fetch).toHaveBeenCalledTimes(1);

        const [url, config] = global.fetch.mock.calls[0];

        expect(url).toBe('/graphql');
        expect(config.method).toBe('POST');
        expect(config.credentials).toBe('same-origin');
        expect(config.headers.Authorization).toBe('Bearer gql-token');
        expect(JSON.parse(config.body).query).toContain('selectableShippingDestinations');
    });

    it('does not request the list again on a later open', async () => {
        init();
        await open();
        await open();

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(optionValues($country)).toEqual(['', 'AT', 'GB', 'US']);
    });

    it('shows the loading overlay until the list fills', async () => {
        init();
        $('#modal-shipping-destination').trigger(ModalEvents.open);

        expect(selector.modal.pending).toBe(true);

        await flushPromises();

        expect(selector.modal.pending).toBe(false);
    });

    it('triggers loaded and focuses the country select after the fill', async () => {
        init();
        const onLoaded = jest.fn();
        $('#modal-shipping-destination').addClass('open').on(ModalEvents.loaded, onLoaded);
        await open();

        expect(onLoaded).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe($country[0]);
    });

    describe('when the list request gives no list', () => {
        let modalClose;
        let alertOpen;

        beforeEach(() => {
            init();
            modalClose = jest.spyOn(selector.modal, 'close');
            alertOpen = jest.spyOn(alertModal(), 'open');
        });

        async function expectNothingVisibleAndRequestAgain() {
            await open();

            expect(alertOpen).not.toHaveBeenCalled();
            expect(modalClose).not.toHaveBeenCalled();
            expect(selector.modal.pending).toBe(false);
            expect(optionValues($country)).toEqual(['']);

            mockFetch(listBody(selectableShippingDestinations));
            await open();

            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(optionValues($country)).toEqual(['', 'AT', 'GB', 'US']);
        }

        it('does nothing visible when the list request fails and requests again on the next open', async () => {
            global.fetch = jest.fn(() => Promise.reject(new Error('network')));

            await expectNothingVisibleAndRequestAgain();
        });

        it('does nothing visible when the settings are null and requests again on the next open', async () => {
            mockFetch({ data: { site: { settings: null } } });

            await expectNothingVisibleAndRequestAgain();
        });

        it('does nothing visible when the list is empty and requests again on the next open', async () => {
            mockFetch(listBody([]));

            await expectNothingVisibleAndRequestAgain();
        });
    });

    it('fills the state select from subdivisions of the selected country', async () => {
        init();
        await open();
        chooseCountry('US');

        expect(optionTexts($subdivision)).toEqual(['Select a state / region', 'California', 'New York']);
        expect(optionValues($subdivision)).toEqual(['', 'CA', 'NY']);
        expect($subdivision.prop('disabled')).toBe(false);
        expect($postalCode.prop('disabled')).toBe(false);
        expect($apply.prop('disabled')).toBe(false);
        expect($('[data-shipping-destination-divider]').text()).toBe('or enter a postcode');
    });

    it('shows only the country field when no country is chosen', async () => {
        init();
        await open();

        expect(isHidden($country.closest('.form-field'))).toBe(false);
        expect(isHidden($subdivisionField())).toBe(true);
        expect(isHidden($hr())).toBe(true);
        expect(isHidden($divider())).toBe(true);
        expect(isHidden($postalCodeField())).toBe(true);
        expect(utils.api.country.getByName).not.toHaveBeenCalled();
    });

    it('preselects the only country', async () => {
        init([selectableShippingDestinations[0]]);
        await open();

        expect($country.val()).toBe('US');
        expect(isHidden($subdivisionField())).toBe(false);
        expect(optionValues($subdivision)).toEqual(['', 'CA', 'NY']);
        expect(labelTexts()).toEqual(['Choose shipping destination', 'Choose shipping destination']);
        expect(selector.shippingDestination).toBeNull();
    });

    it('shows the list when there are more countries', async () => {
        init();
        await open();

        expect($country.val()).toBe('');
        expect(optionValues($country)).toEqual(['', 'AT', 'GB', 'US']);
    });

    it('hides the state field for a country with no subdivisions', async () => {
        init();
        await open();
        chooseCountry('GB');

        expect(isHidden($subdivisionField())).toBe(true);
        expect($divider().text()).toBe('enter a postcode');
    });

    it('preselects the only subdivision', async () => {
        init([{ country: { code: 'CH', name: 'Switzerland', subdivisions: [{ code: 'ZH', name: 'Zurich' }] } }]);
        await open();

        expect(isHidden($subdivisionField())).toBe(false);
        expect(optionValues($subdivision)).toEqual(['', 'ZH']);
        expect($subdivision.val()).toBe('ZH');
    });

    it('keeps an applied empty state for a country with one subdivision on the next open', async () => {
        init([
            { country: { code: 'CH', name: 'Switzerland', subdivisions: [{ code: 'ZH', name: 'Zurich' }] } },
            selectableShippingDestinations[1],
        ]);
        await open();
        spyOn(selector.modal, 'close');
        chooseCountry('CH');
        $subdivision.val('');
        await submit();
        await open();

        expect($country.val()).toBe('CH');
        expect($subdivision.val()).toBe('');
    });

    it('removes the country error when the country changes', async () => {
        init();
        await open();
        selector.showFieldError($country);
        chooseCountry('GB');

        expect($country.closest('.form-field').hasClass('form-field--error')).toBe(false);
        expect($country.closest('.form-field').find('.form-inlineMessage').length).toBe(0);
    });

    it('shows the state list for more subdivisions', async () => {
        init();
        await open();
        chooseCountry('US');

        expect(isHidden($subdivisionField())).toBe(false);
        expect(optionValues($subdivision)).toEqual(['', 'CA', 'NY']);
        expect($subdivision.val()).toBe('');
        expect($divider().text()).toBe('or enter a postcode');
    });

    describe('the postcode block for a country with subdivisions', () => {
        const chooseState = code => $subdivision.val(code).trigger('change');
        const expectPostalCodeHidden = () => {
            expect(isHidden($hr())).toBe(true);
            expect(isHidden($divider())).toBe(true);
            expect(isHidden($postalCodeField())).toBe(true);
        };
        const expectPostalCodeShown = () => {
            expect(isHidden($hr())).toBe(false);
            expect(isHidden($divider())).toBe(false);
            expect(isHidden($postalCodeField())).toBe(false);
        };

        it('is hidden until a state is selected', async () => {
            init();
            await open();
            chooseCountry('US');

            expectPostalCodeHidden();
            expect(utils.api.country.getByName).not.toHaveBeenCalled();
        });

        it('is shown when a state is selected and the country requires postal codes', async () => {
            init();
            await open();
            chooseCountry('US');
            chooseState('CA');

            expect(utils.api.country.getByName)
                .toHaveBeenCalledWith('United States', { baseUrl: context.secureBaseUrl }, expect.any(Function));
            expectPostalCodeShown();
            expect($divider().text()).toBe('or enter a postcode');
        });

        it('stays hidden when a state is selected and the country does not require postal codes', async () => {
            mockGetByName({ requiresPostalCodes: false });
            init();
            await open();
            chooseCountry('US');
            chooseState('CA');

            expect(utils.api.country.getByName).toHaveBeenCalledTimes(1);
            expectPostalCodeHidden();
        });

        it('is hidden and empty when the state is cleared', async () => {
            init();
            await open();
            chooseCountry('US');
            chooseState('CA');
            $postalCode.val('90210');
            chooseState('');

            expectPostalCodeHidden();
            expect($postalCode.val()).toBe('');
        });

        it('is shown for the preselected only subdivision', async () => {
            init([{ country: { code: 'CH', name: 'Switzerland', subdivisions: [{ code: 'ZH', name: 'Zurich' }] } }]);
            await open();

            expect($subdivision.val()).toBe('ZH');
            expect(utils.api.country.getByName).toHaveBeenCalledTimes(1);
            expectPostalCodeShown();
        });

        it('is shown with the applied postcode when the modal opens with an applied state', async () => {
            init();
            await open();
            spyOn(selector.modal, 'close');
            chooseCountry('US');
            chooseState('CA');
            $postalCode.val('10001');
            await submit();
            chooseCountry('GB');
            await open();

            expect($subdivision.val()).toBe('CA');
            expect($postalCode.val()).toBe('10001');
            expectPostalCodeShown();
        });

        it('is hidden when the modal opens with an applied empty state', async () => {
            init([
                { country: { code: 'CH', name: 'Switzerland', subdivisions: [{ code: 'ZH', name: 'Zurich' }] } },
                selectableShippingDestinations[1],
            ]);
            await open();
            spyOn(selector.modal, 'close');
            chooseCountry('CH');
            chooseState('');
            await submit();
            await open();

            expect($subdivision.val()).toBe('');
            expectPostalCodeHidden();
        });
    });

    it('shows the postcode field when the country requires postal codes', async () => {
        init();
        await open();
        chooseCountry('GB');

        expect(utils.api.country.getByName)
            .toHaveBeenCalledWith('United Kingdom', { baseUrl: context.secureBaseUrl }, expect.any(Function));
        expect(isHidden($postalCodeField())).toBe(false);
        expect(isHidden($hr())).toBe(false);
        expect(isHidden($divider())).toBe(false);
    });

    it('hides the postcode field when the country does not require postal codes', async () => {
        init();
        await open();
        spyOn(selector.modal, 'close');
        chooseCountry('GB');
        $postalCode.val('SW1A 1AA');
        await submit();
        mockGetByName({ requiresPostalCodes: false });
        await open();

        expect(isHidden($postalCodeField())).toBe(true);
        expect(isHidden($hr())).toBe(true);
        expect(isHidden($divider())).toBe(true);
        expect($postalCode.val()).toBe('');
    });

    it('shows the postcode field when requiresPostalCodes is undefined', async () => {
        mockGetByName({});
        init();
        await open();
        chooseCountry('GB');

        expect(isHidden($postalCodeField())).toBe(false);
    });

    it('shows state_error when the country request fails', async () => {
        jest.spyOn(utils.api.country, 'getByName')
            .mockImplementation((name, options, callback) => callback(new Error('missing'), null));
        const alertOpen = jest.spyOn(alertModal(), 'open');
        init();
        await open();
        chooseCountry('GB');

        expect(alertOpen).toHaveBeenCalledTimes(1);
        expect(alertModal().$content.text()).toBe(context.state_error);
    });

    it('clears the state, the postcode and the error when the country changes', async () => {
        init();
        await open();
        chooseCountry('US');
        $subdivision.val('CA');
        $postalCode.val('SW1A');
        selector.showFieldError($postalCode);
        chooseCountry('GB');

        expect($subdivision.val()).toBe('');
        expect($postalCode.val()).toBe('');
        expect($('.form-field--error').length).toBe(0);
        expect($('.form-inlineMessage').length).toBe(0);
    });

    it('keeps Apply disabled without a country', async () => {
        init();
        await open();
        chooseCountry('US');
        chooseCountry('');

        expect($apply.prop('disabled')).toBe(true);
    });

    it('does nothing on submit without a country', async () => {
        init();
        await open();
        const modal = modalFactory('#modal-shipping-destination')[0];
        spyOn(modal, 'close');
        await submit();

        expect(selector.shippingDestination).toBeNull();
        expect(modal.close).not.toHaveBeenCalled();
    });

    it('applies the country only and closes the modal', async () => {
        init();
        await open();
        const modal = modalFactory('#modal-shipping-destination')[0];
        spyOn(modal, 'close');
        chooseCountry('GB');
        await submit();

        expect(labelTexts()).toEqual(['United Kingdom', 'United Kingdom']);
        expect(selector.shippingDestination).toEqual({ countryCode: 'GB', subdivisionCode: '', postalCode: '' });
        expect(modal.close).toHaveBeenCalledTimes(1);
    });

    it('shows a country name with HTML characters as text in the labels', async () => {
        init();
        await open();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        chooseCountry('AT');
        await submit();

        expect(labelTexts()).toEqual(['Austria <b>', 'Austria <b>']);
        expect($labels().find('b').length).toBe(0);
    });

    it('applies the subdivision and the trimmed postcode', async () => {
        init();
        await open();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        chooseCountry('US');
        $subdivision.val('CA');
        $postalCode.val('  10001 ');
        await submit();

        expect(labelTexts()).toEqual(['California, United States', 'California, United States']);
        expect(selector.shippingDestination).toEqual({ countryCode: 'US', subdivisionCode: 'CA', postalCode: '10001' });
    });

    it('applies a postcode of spaces only with no error', async () => {
        init();
        await open();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        chooseCountry('GB');
        $postalCode.val('   ');
        await submit();

        expect(JSON.parse(global.fetch.mock.calls[1][1].body).variables.shippingDestination.postalCode).toBe('');
        expect(selector.shippingDestination.postalCode).toBe('');
        expect(labelTexts()).toEqual(['United Kingdom', 'United Kingdom']);
        expect($('.form-field--error').length).toBe(0);
    });

    it('sends the choice with the shopperPreferences directive', async () => {
        init();
        await open();
        spyOn(selector.modal, 'close');
        chooseCountry('US');
        $subdivision.val('CA');
        $postalCode.val('90210');
        await submit();

        const [url, config] = global.fetch.mock.calls[1];
        const { query, variables } = JSON.parse(config.body);

        expect(url).toBe('/graphql');
        expect(config.headers.Authorization).toBe('Bearer gql-token');
        expect(query).toContain('@shopperPreferences(shippingDestination: $shippingDestination)');
        expect(variables).toEqual({ shippingDestination: { countryCode: 'US', subdivisionCode: 'CA', postalCode: '90210' } });
    });

    it('applies the choice when the resolved country is equal', async () => {
        init();
        await open();
        spyOn(selector.modal, 'close');
        chooseCountry('US');
        $subdivision.val('CA');
        await submit();

        expect(labelTexts()).toEqual(['California, United States', 'California, United States']);
        expect(selector.modal.close).toHaveBeenCalledTimes(1);
    });

    describe('when the resolved country is not the sent country', () => {
        async function expectCountryErrorAndListRequest(apply) {
            init();
            await open();
            spyOn(selector.modal, 'close');
            mockGraphql({ apply });
            chooseCountry('US');
            await submit();

            const $field = $country.closest('.form-field');

            expect(selector.shippingDestination).toBeNull();
            expect(labelTexts()).toEqual(['Choose shipping destination', 'Choose shipping destination']);
            expect(selector.modal.close).not.toHaveBeenCalled();
            expect($field.hasClass('form-field--error')).toBe(true);
            expect($field.find('.form-inlineMessage').text()).toBe('We do not ship to this destination.');
            expect($field.find('.form-inlineMessage').attr('id')).toBe('countryCode-msg');
            expect($country.attr('aria-describedby')).toBe('countryCode-msg');

            await open();

            expect(listRequestCount()).toBe(1);
        }

        it('shows the country error and requests the list on the next open when the country differs', async () => {
            await expectCountryErrorAndListRequest(() => resolvedBody({ countryCode: 'CA', subdivisionCode: null, postalCode: null }));
        });

        it('shows the country error and requests the list on the next open when resolved is null', async () => {
            await expectCountryErrorAndListRequest(() => resolvedBody(null));
        });

        it('shows the country error and requests the list on the next open when shippingDestination is null', async () => {
            await expectCountryErrorAndListRequest(() => ({ data: { shopperPreferences: { shippingDestination: null } } }));
        });
    });

    it('shows the postcode error when the postcode is dropped', async () => {
        init();
        await open();
        spyOn(selector.modal, 'close');
        mockGraphql({ apply: () => resolvedBody({ countryCode: 'GB', subdivisionCode: null, postalCode: null }) });
        chooseCountry('GB');
        $postalCode.val('SW1A 1AA');
        await submit();

        const $field = $postalCode.closest('.form-field');

        expect(selector.shippingDestination).toBeNull();
        expect(selector.modal.close).not.toHaveBeenCalled();
        expect($field.hasClass('form-field--error')).toBe(true);
        expect($postalCode.attr('aria-describedby')).toBe('postalCode-msg');
        expect($country.closest('.form-field').hasClass('form-field--error')).toBe(false);

        await open();

        expect(listRequestCount()).toBe(0);
    });

    it('refills the list once after a mismatch and keeps the applied choice', async () => {
        init();
        await open();
        spyOn(selector.modal, 'close');
        chooseCountry('US');
        $subdivision.val('CA');
        await submit();
        await open();
        mockGraphql({ apply: () => resolvedBody({ countryCode: 'US', subdivisionCode: null, postalCode: null }) });
        chooseCountry('GB');
        await submit();
        await open();

        expect(listRequestCount()).toBe(1);
        expect(optionValues($country)).toEqual(['', 'AT', 'GB', 'US']);
        expect($country.val()).toBe('US');
        expect($subdivision.val()).toBe('CA');
    });

    describe('when the Apply request fails', () => {
        let alertOpen;

        beforeEach(async () => {
            init();
            await open();
            spyOn(selector.modal, 'close');
            alertOpen = jest.spyOn(alertModal(), 'open');
            chooseCountry('GB');
        });

        function expectGenericError() {
            expect(alertOpen).toHaveBeenCalledTimes(1);
            expect(alertModal().$content.text()).toBe(context.genericError);
            expect(labelTexts()).toEqual(['Choose shipping destination', 'Choose shipping destination']);
            expect(selector.shippingDestination).toBeNull();
            expect(selector.modal.close).not.toHaveBeenCalled();
            expect($apply.prop('disabled')).toBe(false);
            expect(selector.modal.pending).toBe(false);
        }

        it('shows genericError when the request fails', async () => {
            global.fetch = jest.fn(() => Promise.reject(new Error('network')));
            await submit();

            expectGenericError();
        });

        it('shows genericError when the response has no data', async () => {
            mockGraphql({ apply: () => ({ errors: [{ message: 'Unauthorized' }] }) });
            await submit();

            expectGenericError();
        });
    });

    it('disables Apply during the request', async () => {
        init();
        await open();
        spyOn(selector.modal, 'close');
        chooseCountry('GB');
        $('[data-shipping-destination-form]').trigger('submit');

        expect($apply.prop('disabled')).toBe(true);
        expect(selector.modal.pending).toBe(true);

        await flushPromises();

        expect($apply.prop('disabled')).toBe(false);
        expect(selector.modal.pending).toBe(false);
    });

    it('does not write to storage or cookies on Apply', async () => {
        init();
        await open();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        spyOn(Storage.prototype, 'setItem');
        const cookie = document.cookie;
        chooseCountry('GB');
        await submit();

        expect(Storage.prototype.setItem).not.toHaveBeenCalled();
        expect(document.cookie).toBe(cookie);
    });

    it('refills the form with the applied choice when the modal opens again', async () => {
        init();
        await open();
        spyOn(modalFactory('#modal-shipping-destination')[0], 'close');
        chooseCountry('US');
        $subdivision.val('CA');
        $postalCode.val('10001');
        await submit();
        chooseCountry('GB');
        $('#modal-shipping-destination').trigger(ModalEvents.open);

        expect($country.val()).toBe('US');
        expect($subdivision.val()).toBe('CA');
        expect($postalCode.val()).toBe('10001');
    });

    it('resets the form when the modal opens with no applied choice', async () => {
        init();
        await open();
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

    it('shows the field error once and clears it on input', async () => {
        init();
        await open();
        chooseCountry('GB');
        selector.showFieldError($postalCode);
        selector.showFieldError($postalCode);

        const $field = $postalCode.closest('.form-field');

        expect($field.hasClass('form-field--error')).toBe(true);
        expect($field.find('.form-inlineMessage').length).toBe(1);
        expect($field.find('.form-inlineMessage').text()).toBe('We do not ship to this destination.');
        expect(document.activeElement).toBe($postalCode[0]);

        $postalCode.trigger('input');

        expect($field.hasClass('form-field--error')).toBe(false);
        expect($field.find('.form-inlineMessage').length).toBe(0);
    });

    describe('the optional text', () => {
        it('is hidden when only the country field is shown', async () => {
            init();
            await open();

            expect(isHidden($optional())).toBe(true);
        });

        it('is shown for a country with subdivisions', async () => {
            mockGetByName({ requiresPostalCodes: false });
            init();
            await open();
            chooseCountry('US');

            expect(isHidden($optional())).toBe(false);
            expect(optionalText()).toBe('State or region and postcode are optional.');
        });

        it('is shown for a country with postcodes and no subdivisions', async () => {
            init();
            await open();
            chooseCountry('GB');

            expect(isHidden($optional())).toBe(false);
            expect(optionalText()).toBe('State or region and postcode are optional.');
        });

        it('is hidden for a country with no subdivisions and no postcodes', async () => {
            mockGetByName({ requiresPostalCodes: false });
            init();
            await open();
            chooseCountry('GB');

            expect(isHidden($optional())).toBe(true);
        });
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

        describe.each([200, 600])('when the list response takes %i ms', delay => {
            const $modal = () => $('#modal-shipping-destination');
            const nextEvent = name => new Promise(resolve => { $modal().one(name, resolve); });
            const $headerTrigger = () => $('.navUser a[data-reveal-id="modal-shipping-destination"]');

            beforeEach(() => {
                global.fetch = jest.fn((url, config) => {
                    if (!JSON.parse(config.body).query.includes('selectableShippingDestinations')) {
                        return Promise.reject(new Error('network'));
                    }

                    return new Promise(resolve => {
                        setTimeout(() => resolve({ json: () => Promise.resolve(listBody(selectableShippingDestinations)) }), delay);
                    });
                });
            });

            async function openFrom($trigger) {
                const events = Promise.all([nextEvent(ModalEvents.opened), nextEvent(ModalEvents.loaded)]);

                $trigger[0].focus();
                click($trigger);
                await events;
            }

            async function closeModal() {
                const closed = nextEvent(ModalEvents.closed);

                selector.modal.close();
                await closed;
            }

            it('returns the focus to the header trigger after close', async () => {
                await openFrom($headerTrigger());

                expect(document.activeElement).toBe($country[0]);

                await closeModal();

                expect(document.activeElement).toBe($headerTrigger()[0]);
            });

            it('returns the focus to the mobile toggle after close', async () => {
                const $toggle = $('[data-mobile-menu-toggle="menu"]');

                $toggle[0].focus();
                click($toggle);
                await openFrom($('#menu a[data-reveal-id="modal-shipping-destination"]'));

                expect(document.activeElement).toBe($country[0]);

                await closeModal();

                expect(document.activeElement).toBe($toggle[0]);
            });

            it('gives the trigger to the genericError alert', async () => {
                await openFrom($headerTrigger());
                jest.spyOn(alertModal(), 'open').mockImplementation(() => {});
                chooseCountry('GB');
                await submit();

                expect(alertModal().$preModalFocusedEl[0]).toBe($headerTrigger()[0]);
            });
        });
    });
});
