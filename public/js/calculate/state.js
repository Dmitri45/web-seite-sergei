import { SERVICE_SELECTION_STORAGE_KEY } from './constants.js';
import { SERVICE_LABELS } from './serviceLabels.js';

/**
 * Mutable calculator state shared across modular calculator flows.
 * @type {Object}
 */
export const calcState = {
	selectedKitchenCondition: '',
	selectedTransportation: '',
	selectedAssembly: '',
	currentForm: null,
	selectedTransportFrom: null,
	selectedTransportVia: [],
	selectedTransportTo: null,
	selectedFormTransportFrom: null,
	selectedFormTransportTo: null,
	selectedServiceArea: null,
	selectedOfferAddress: '',
	latestCalculationResult: null,
	latestFrontendFormPayload: null
};

const SERVICE_ASIDE_DETAILS = {
	[SERVICE_LABELS.KITCHEN_TRANSPORT]: {
		items: [
			'Sicherer Küchentransport',
			'Küchenabbau optional',
			'Küchenaufbau optional'
		],
		subitems: [
			'Transportpreis online',
			'Abbau & Aufbau bei Bedarf',
			'Persönliches Angebot auf Anfrage'
		]
	}
};

const BREADCRUMB_CATEGORY_LINKS = {
	KÜCHENSERVICE: { label: 'Küchenservice', href: '/kuechenservice' },
	MÖBELSERVICE: { label: 'Möbelservice', href: '/moebelservice' },
	HANDWERK: { label: 'Handwerk', href: '/handwerk' },
	GARTENSERVICE: { label: 'Gartenservice', href: '/gartenservice' }
};

const SERVICE_CATEGORY_BY_LABEL = {
	[SERVICE_LABELS.KITCHEN_TRANSPORT]: 'KÜCHENSERVICE',
	[SERVICE_LABELS.KITCHEN_ASSEMBLY]: 'KÜCHENSERVICE',
	[SERVICE_LABELS.KITCHEN_ADJUSTMENT]: 'KÜCHENSERVICE',
	[SERVICE_LABELS.KITCHEN_DISMANTLING]: 'KÜCHENSERVICE',
	[SERVICE_LABELS.CUSTOM_KITCHEN]: 'KÜCHENSERVICE',
	[SERVICE_LABELS.FURNITURE_ASSEMBLY]: 'MÖBELSERVICE',
	[SERVICE_LABELS.FURNITURE_DISPOSAL]: 'MÖBELSERVICE',
	[SERVICE_LABELS.MOVING_HELPERS]: 'MÖBELSERVICE',
	[SERVICE_LABELS.SMALL_TRANSPORTS]: 'MÖBELSERVICE',
	[SERVICE_LABELS.CUSTOM_FURNITURE]: 'MÖBELSERVICE',
	[SERVICE_LABELS.FINE_PLASTER]: 'HANDWERK',
	[SERVICE_LABELS.WALL_PLASTERING]: 'HANDWERK',
	[SERVICE_LABELS.DRYWALL]: 'HANDWERK',
	[SERVICE_LABELS.JOINT_CLEANING]: 'GARTENSERVICE',
	[SERVICE_LABELS.HEDGE_TRIMMING]: 'GARTENSERVICE',
	[SERVICE_LABELS.LAWN_MOWING]: 'GARTENSERVICE',
	[SERVICE_LABELS.LAWN_INSTALLATION]: 'GARTENSERVICE',
	[SERVICE_LABELS.ROOT_REMOVAL]: 'GARTENSERVICE',
	[SERVICE_LABELS.PAVING]: 'GARTENSERVICE',
	[SERVICE_LABELS.FENCE_ASSEMBLY]: 'GARTENSERVICE',
	[SERVICE_LABELS.MINI_EXCAVATOR]: 'GARTENSERVICE',
	[SERVICE_LABELS.GARDEN_HOUSE_ASSEMBLY]: 'GARTENSERVICE',
	[SERVICE_LABELS.GARDEN_HOUSE_RENOVATION]: 'GARTENSERVICE',
	[SERVICE_LABELS.HEDGE_REMOVAL]: 'GARTENSERVICE',
	[SERVICE_LABELS.SMALL_TREE_FELLING]: 'GARTENSERVICE',
	[SERVICE_LABELS.SHRUB_TRIMMING]: 'GARTENSERVICE',
	[SERVICE_LABELS.GREEN_WASTE_DISPOSAL]: 'GARTENSERVICE',
	[SERVICE_LABELS.CANOPY_ASSEMBLY]: 'GARTENSERVICE',
	[SERVICE_LABELS.WOOD_CHIPPING]: 'GARTENSERVICE'
};

/**
 * Reads the selected service data from sessionStorage.
 * @returns {{label?: string, image?: string, category?: string}|null} Selected service data.
 */
export function getSelectedServiceData() {
	try {
		const raw = sessionStorage.getItem(SERVICE_SELECTION_STORAGE_KEY);
		return raw ? JSON.parse(raw) : null;
	} catch (_) {
		return null;
	}
}

/**
 * Persists selected service data to sessionStorage.
 * @param {{label?: string, image?: string, category?: string}} serviceData - Selected service metadata.
 * @returns {void}
 */
export function setSelectedServiceData(serviceData) {
	try {
		sessionStorage.setItem(SERVICE_SELECTION_STORAGE_KEY, JSON.stringify(serviceData));
	} catch (_) {
		// Ignore sessionStorage errors (private mode / disabled storage).
	}
}

/**
 * Appends one breadcrumb separator to a breadcrumb navigation.
 * @param {HTMLElement} container - Breadcrumb navigation element.
 * @returns {void}
 */
function appendBreadcrumbSeparator(container) {
	const separator = document.createElement('span');
	separator.className = 'breadcrumbs__separator';
	separator.setAttribute('aria-hidden', 'true');
	separator.textContent = '›';
	container.append(separator);
}

/**
 * Updates the calculator breadcrumb path to match the selected service.
 * @param {{label?: string, category?: string}|null} serviceData - Selected service metadata.
 * @returns {void}
 */
function applySelectedServiceBreadcrumbs(serviceData) {
	const breadcrumbs = document.querySelector('.breadcrumbs');
	if (!breadcrumbs || !serviceData?.label) return;

	const categoryKey = serviceData.category || SERVICE_CATEGORY_BY_LABEL[serviceData.label];
	const category = BREADCRUMB_CATEGORY_LINKS[categoryKey];
	if (!category) return;

	breadcrumbs.textContent = '';

	const startLink = document.createElement('a');
	startLink.href = '/';
	startLink.textContent = 'Startseite';
	breadcrumbs.append(startLink);

	appendBreadcrumbSeparator(breadcrumbs);

	const categoryLink = document.createElement('a');
	categoryLink.href = category.href;
	categoryLink.textContent = category.label;
	breadcrumbs.append(categoryLink);

	appendBreadcrumbSeparator(breadcrumbs);

	const currentPage = document.createElement('span');
	currentPage.setAttribute('aria-current', 'page');
	currentPage.textContent = serviceData.label;
	breadcrumbs.append(currentPage);
}

/**
 * Applies selected service metadata to the calculator page UI.
 * @param {{label?: string, image?: string, category?: string}|null} serviceData - Selected service metadata.
 * @returns {void}
 */
export function applySelectedServiceData(serviceData) {
	if (!serviceData) return;

	const heroEyebrow = document.querySelector('.hero-eyebrow');
	const heroTitle = document.querySelector('.hero-title');
	const asideTitle = document.querySelector('#selectedServiceAsideTitle');
	const previewImage = document.querySelector('#selectedServicePreviewImage');
	const asideItems = document.querySelectorAll('.calc-placeholder__list li');
	const asideSubitems = document.querySelectorAll('.calc-placeholder__sublist li');
	const asideDetails = serviceData.label ? SERVICE_ASIDE_DETAILS[serviceData.label] : null;

	if (heroEyebrow && serviceData.category) heroEyebrow.textContent = serviceData.category;
	if (heroTitle && serviceData.label) heroTitle.textContent = serviceData.label;
	if (asideTitle && serviceData.label) asideTitle.textContent = serviceData.label;
	if (previewImage && serviceData.image) previewImage.src = serviceData.image;
	if (asideDetails) {
		asideItems.forEach((item, index) => {
			if (asideDetails.items[index]) item.textContent = asideDetails.items[index];
		});
		asideSubitems.forEach((item, index) => {
			if (asideDetails.subitems[index]) item.textContent = asideDetails.subitems[index];
		});
	}
	if (serviceData.label) document.title = `${serviceData.label} – S.K SERVICE`;
	applySelectedServiceBreadcrumbs(serviceData);
}
