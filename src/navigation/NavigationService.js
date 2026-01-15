import React from 'react';

// Minimal navigation service to avoid circular imports between navigator and screens.
// Export a mutable ref object and small helpers. Screens should import from here
// instead of importing the whole `RootNavigator`.

export const navigationRef = React.createRef();
export const isReadyRef = { current: false };

export function setNavigation(ref) {
  try {
    navigationRef.current = ref;
  } catch (e) {
    // ignore
  }
}

export function navigate(name, params) {
  try {
    if (navigationRef.current && typeof navigationRef.current.isReady === 'function' && navigationRef.current.isReady()) {
      navigationRef.current.navigate(name, params);
    }
  } catch (e) {
    // ignore until ready
  }
}

export function goBack() {
  try {
    if (navigationRef.current && typeof navigationRef.current.canGoBack === 'function' && navigationRef.current.canGoBack()) {
      navigationRef.current.goBack();
    }
  } catch (e) {
    // ignore
  }
}

// Helper: navigate to PropertyDetail from anywhere. Defaults to routing via the
// `Home` tab. If that fails it will try a direct navigation to `PropertyDetail`.
export function navigateToPropertyDetail(propertyIdOrObj, fromTab = 'Home') {
  try {
    const nav = navigationRef.current;
    if (!nav) return;

    // Normalize input: accept either an id or a property object from the API
    let id = null;
    if (propertyIdOrObj == null) return;
    if (typeof propertyIdOrObj === 'object') {
      const obj = propertyIdOrObj;
      id = obj.id || obj.property_id || obj.data?.id || obj.data?.property_id || obj?.property?.id || null;
    } else {
      id = propertyIdOrObj;
    }
    if (!id) return;

    // Preferred: direct root-level navigation to PropertyDetail
    try {
      nav.navigate('PropertyDetail', { id });
      return;
    } catch (e) {
      // ignore and fall back to nested route
    }

    // Fallback: route via Main -> <Tab> -> PropertyDetail
    try {
      nav.navigate('Main', {
        screen: fromTab,
        params: { screen: 'PropertyDetail', params: { id } },
      });
      return;
    } catch (e) {
      // ignore and try parent navigate
    }

    // Final fallback: attempt parent navigate to ensure nested stacks are targeted
    try {
      nav.getParent?.()?.navigate?.('Main', { screen: fromTab, params: { screen: 'PropertyDetail', params: { id } } });
    } catch (e2) {
      // give up silently
    }
  } catch (e) {
    // ignore
  }
}

export default {
  navigationRef,
  isReadyRef,
  setNavigation,
  navigate,
  goBack,
};
