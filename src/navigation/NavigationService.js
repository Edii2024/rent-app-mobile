import React from 'react';

// Minimal navigation service to avoid circular imports between navigator and screens.
// Export a mutable ref object and small helpers. Screens should import from here
// instead of importing the whole `RootNavigator`.

export const navigationRef = React.createRef();
export const isReadyRef = { current: false };

// Queue for navigation attempts before ready
let navigationQueue = [];

export function setNavigation(ref) {
  try {
    navigationRef.current = ref;
  } catch (e) {
    // ignore
  }
}

export function navigate(name, params) {
  // If not ready, queue the navigation
  if (!isReadyRef?.current) {
    navigationQueue.push({ type: 'navigate', name, params });
    return false;
  }
  
  try {
    const ref = navigationRef.current;
    if (!ref) {
      return false;
    }
    
    // Check if isReady function exists and returns true
    if (typeof ref.isReady === 'function' && ref.isReady()) {
      ref.navigate(name, params);
      return true;
    }
    
    return false;
  } catch (e) {
    return false;
  }
}

export function goBack() {
  // Don't queue goBack - just fail silently if not ready
  if (!isReadyRef?.current) {
    return false;
  }
  
  try {
    const ref = navigationRef.current;
    if (!ref) {
      return false;
    }
    
    if (typeof ref.canGoBack === 'function' && ref.canGoBack()) {
      ref.goBack();
      return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}

// Called when navigation becomes ready - process queued navigations
export function onNavigationReady() {
  console.log('🎉 NavigationContainer is READY!');
  isReadyRef.current = true;
  
  // Process any queued navigation attempts
  if (navigationQueue.length > 0) {
    console.log(`📋 Processing ${navigationQueue.length} queued navigation(s)`);
    const queue = [...navigationQueue];
    navigationQueue = [];
    
    // Use setTimeout to ensure container is fully ready
    setTimeout(() => {
      queue.forEach(({ type, name, params }) => {
        if (type === 'navigate') {
          navigate(name, params);
        }
      });
    }, 100);
  }
}

// Helper: navigate to PropertyDetail from anywhere. Defaults to routing via the
// `Home` tab. If that fails it will try a direct navigation to `PropertyDetail`.
export function navigateToPropertyDetail(propertyIdOrObj, fromTab = 'Home') {
  // Don't even try if navigation isn't ready
  if (!isReadyRef?.current) {
    return false;
  }
  
  try {
    const nav = navigationRef.current;
    if (!nav || (typeof nav.isReady === 'function' && !nav.isReady())) {
      return false;
    }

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
