interface DBusCall extends QmlObject {
    arguments: any[];
    call(): void;
    readonly finished: QSignal<any[]>;
    readonly failed: QSignal<[]>;
}
