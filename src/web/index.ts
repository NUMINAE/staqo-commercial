import { mount, supportsCity } from "./CityApp";

/* Browser entry for the watch page: window.StaqoCity.mount(element, options) */
(window as unknown as { StaqoCity: unknown }).StaqoCity = { mount, supportsCity };
