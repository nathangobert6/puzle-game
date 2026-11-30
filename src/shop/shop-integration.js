/**
 * Shop integration with main app
 *
 * Renders shop screen and manages navigation between menu and shop
 */

import { renderShopScreen } from './shop-screen.js';
import { createShopController } from './shop-controller.js';

export function setupShopIntegration(root, { language = 'en', onBack = null } = {}) {
  // Render shop screen (appends to root, doesn't replace it)
  renderShopScreen(root, { language, storage: localStorage });

  // Get the shop screen element
  const shopScreen = root.querySelector('.shop-screen');
  if (!shopScreen) {
    console.error('Shop screen not found');
    return { shopScreen: null, cleanup: () => {} };
  }

  // Get the main menu
  const mainMenu = root.querySelector('.main-menu');
  if (!mainMenu) {
    console.warn('Main menu not found during shop setup');
  }

  // Hide the menu when showing shop
  if (mainMenu) {
    mainMenu.hidden = true;
  }
  shopScreen.hidden = false;

  // Create shop controller to handle interactions
  const controller = createShopController(shopScreen, localStorage, language);
  
  // Set the back callback BEFORE binding (so onBackClick has access to it)
  controller.onBack = onBack;
  
  // Bind the back button with fresh listener
  if (onBack) {
    const backButton = shopScreen.querySelector('.shop-back-button');
    if (backButton) {
      // Remove any old listeners by cloning
      const newBackButton = backButton.cloneNode(true);
      backButton.replaceWith(newBackButton);
      
      // Add fresh listener
      newBackButton.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        controller.cleanup();
        
        // Hide shop, show menu
        shopScreen.hidden = true;
        if (mainMenu) {
          mainMenu.hidden = false;
        }
        
        // Call the navigation callback
        onBack();
      });
    }
  }

  // Update button states
  controller.updateItemButtons();

  return {
    shopScreen,
    controller,
    cleanup: () => {
      controller.cleanup();
      // Remove shop screen from DOM
      shopScreen.remove();
      
      // Show menu again
      if (mainMenu) {
        mainMenu.hidden = false;
      }
    },
  };
}
