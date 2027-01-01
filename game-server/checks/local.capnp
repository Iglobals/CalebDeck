using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
 services = [
  (name="game", worker=(
   compatibilityDate="2025-09-06",
   modules=[(name="worker.js",esModule=embed "worker.mjs")],
   bindings=[
    (name="ROOMS",durableObjectNamespace=(className="Campus")),
    (name="ENABLED",text="true"),
    (name="DECK_ORIGIN",text="https://campus.example"),
    (name="ADMIN_ORIGIN",text="https://admin.example"),
    (name="LOCAL_BRIDGE",service="bridge")
   ],
   durableObjectNamespaces=[(className="Campus",uniqueKey="caleb-life-local")],
   durableObjectStorage=(inMemory=void)
  )),
  (name="bridge",external=(address="127.0.0.1:8793",http=()))
 ],
 sockets=[(name="test",address="127.0.0.1:8792",http=(),service="game")]
);
