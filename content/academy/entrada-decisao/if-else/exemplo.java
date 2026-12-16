import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Temperatura agora (°C): ");
        int temp = sc.nextInt();

        if (temp >= 30) {
            System.out.println("Calor: água e protetor solar.");
        } else if (temp >= 20) {
            System.out.println("Agradável: bom dia para estudar Java.");
        } else if (temp >= 10) {
            System.out.println("Fresco: leve um casaco.");
        } else {
            System.out.println("Frio: chocolate quente e código.");
        }

        String turno = "noite";
        if (turno.equals("noite")) {          // texto se compara com equals
            System.out.println("Bom estudo noturno!");
        }
    }
}
