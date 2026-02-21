export class EventEmitter {
  constructor() {
      // A storage for events, using a Map for better key management
      this.events = new Map();
  }

  /**
   * Subscribe to an event with a callback function.
   * @param {string} eventName - The name of the event.
   * @param {Function} callback - The function to execute when the event is published.
   */
  subscribe(eventName, callback) {
      if (typeof callback !== 'function') {
          console.error(`Callback for event "${eventName}" is not a function.`);
          return;
      }

      if (!this.events.has(eventName)) {
          this.events.set(eventName, new Set()); // Use a Set to avoid duplicate callbacks
      }
      this.events.get(eventName).add(callback);
  }

  /**
   * Publish (trigger) an event, running all registered callbacks.
   * @param {string} eventName - The name of the event.
   * @param {*} data - Optional data to pass to the callbacks.
   */
  publish(eventName, ...data) {
      if (this.events.has(eventName)) {
          // Iterate over a copy of the Set to prevent issues if callbacks modify the Set
          [...this.events.get(eventName)].forEach(callback => {
              try {
                  callback(...data);
              } catch (error) {
                  console.error(`Error in callback for event "${eventName}":`, error);
              }
          });
      }
  }

  /**
   * Unsubscribe a specific callback from an event.
   * @param {string} eventName - The name of the event.
   * @param {Function} callback - The specific function to remove.
   */
  unsubscribe(eventName, callback) {
      if (this.events.has(eventName)) {
          this.events.get(eventName).delete(callback);
          // Optionally, clean up the event if no callbacks remain
          if (this.events.get(eventName).size === 0) {
              this.events.delete(eventName);
          }
      }
  }
}
