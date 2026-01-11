import React from "react";
import { useApiOptimizer } from "optimizer";

function App() {
  // Example: call the hook with an API URL
  const data = useApiOptimizer("https://jsonplaceholder.typicode.com/posts");

  return (
    <div>
      <h1>API Optimizer Data</h1>
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}

export default App;
