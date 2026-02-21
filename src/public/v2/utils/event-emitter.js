export class EventEmitter {
  constructor() {
    this.events = new Map()
  }

  subscribe(eventName, callback) {
    if (typeof callback !== 'function') {
      console.error(`Callback for event "${eventName}" is not a function.`)
      return
    }
    if (!this.events.has(eventName)) {
      this.events.set(eventName, new Set())
    }
    this.events.get(eventName).add(callback)
  }

  publish(eventName, ...data) {
    if (this.events.has(eventName)) {
      [...this.events.get(eventName)].forEach((callback) => {
        try {
          callback(...data)
        } catch (error) {
          console.error(`Error in callback for event "${eventName}":`, error)
        }
      })
    }
  }

  unsubscribe(eventName, callback) {
    if (this.events.has(eventName)) {
      this.events.get(eventName).delete(callback)
      if (this.events.get(eventName).size === 0) {
        this.events.delete(eventName)
      }
    }
  }
}
